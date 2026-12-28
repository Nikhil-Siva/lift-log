#!/usr/bin/env bash
# Runs the real migration on a throwaway Postgres with a stand-in for Supabase's auth schema.
set -euo pipefail
cd "$(dirname "$0")/.."; BIN=$(ls -d /usr/lib/postgresql/*/bin | tail -1); D=$(mktemp -d); U=(); [ "$(id -u)" = 0 ] && { chown postgres "$D"; U=(runuser -u postgres --); }
trap '"${U[@]}" "$BIN/pg_ctl" -D "$D/d" -m immediate stop >/dev/null 2>&1; rm -rf "$D"' EXIT
"${U[@]}" "$BIN/initdb" -D "$D/d" -A trust >/dev/null; "${U[@]}" "$BIN/pg_ctl" -D "$D/d" -o "-k $D -c listen_addresses=''" -l "$D/log" -w start >/dev/null
Q=("${U[@]}" psql -h "$D" -d postgres -v ON_ERROR_STOP=1 -qAt)
"${Q[@]}" <<'S'
create role anon nologin; create role authenticated nologin; create schema auth; create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
S
"${Q[@]}" < supabase/migrations/0001_init.sql
"${Q[@]}" <<'S'
create schema t; create function t.ok(c boolean, m text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAILED: %', m; end if; raise notice 'ok: %', m; end $$;
grant usage on schema t to authenticated, anon;
create function t.fails(q text, m text) returns void language plpgsql as $$ begin begin execute q; exception when others then raise notice 'ok: % (%)', m, sqlerrm; return; end; raise exception 'FAILED: %', m; end $$;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select t.ok(push_records('[{"kind":"session","id":"s1","data":{"v":1},"updated_at_ms":100,"deleted":false},{"kind":"program","id":"p1","data":{"v":1},"updated_at_ms":100,"deleted":false}]') = 2, 'A saves two records');
select t.ok(push_records('[{"kind":"session","id":"s1","data":{"v":0},"updated_at_ms":50,"deleted":false}]') = 0, 'an older edit is ignored');
select t.ok(push_records('[{"kind":"session","id":"s1","data":{"v":2},"updated_at_ms":200,"deleted":false}]') = 1, 'a newer edit is saved');
select t.ok((select data->>'v' from records where id='s1') = '2', 'a newer edit wins');
select t.ok((select count(*) from pull_records('epoch')) = 2, 'A pulls both');
select t.ok((select count(*) from (select * from pull_records('epoch','',1)) x) = 1 and (select count(*) from (select f.* from (select * from pull_records('epoch','',1)) l, pull_records(l.synced_at, l.kind||':'||l.id, 1) f) y) = 1, 'paging continues without repeats');
select t.fails($$select push_records('[{"kind":"hack","id":"x","data":{},"updated_at_ms":1,"deleted":false}]')$$, 'unknown kinds are rejected');
select t.ok(push_records('[{"kind":"body","id":"f","data":{},"updated_at_ms":99999999999999,"deleted":false}]') = 1, 'a future timestamp is accepted');
select t.ok((select updated_at_ms < 99999999999999 from records where id='f'), 'but capped to now');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select t.ok((select count(*) from records) = 0 and (select count(*) from pull_records('epoch')) = 0, 'B cannot see A');
update records set data = '{"v":"stolen"}' where id = 's1';
select t.fails($$insert into records (user_id, kind, id, data, updated_at_ms) values ('00000000-0000-0000-0000-00000000000a','session','evil','{}',1)$$, 'B cannot write as A');
select t.fails('delete from records', 'hard deletes are not allowed');
select t.ok(push_records('[{"kind":"session","id":"s1","data":{"v":"b"},"updated_at_ms":1,"deleted":false}]') = 1, 'B can use the same id without a clash');
set request.jwt.claim.sub = ''; select t.fails('select push_records(''[]'')', 'no user, no writes');
reset role; set role anon; select t.fails('select * from records', 'signed-out visitors read nothing'); select t.fails('select pull_records(''epoch'')', 'signed-out visitors call nothing');
reset role; select t.ok((select data->>'v' from records where id='s1' and user_id='00000000-0000-0000-0000-00000000000a') = '2', 'A is untouched');
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a'; select delete_my_account(); reset role;
select t.ok((select count(*) from records where user_id='00000000-0000-0000-0000-00000000000a') = 0 and (select count(*) from records) = 1 and (select count(*) from auth.users) = 1, 'deleting an account removes only that person');
-- Scale: 2,000 people with 250 rows each
insert into auth.users select md5('u'||g)::uuid from generate_series(1,2000) g;
insert into records (user_id, kind, id, data, updated_at_ms, synced_at) select md5('u'||g)::uuid, 'session', 's'||i, jsonb_build_object('n', repeat('x', 200)), i, now() - (i||' hours')::interval from generate_series(1,2000) g, generate_series(1,250) i; analyze records;
S
"${Q[@]}" -c "set role authenticated" -c "set request.jwt.claim.sub to '$(printf u7 | md5sum | cut -c1-32)'" -c "explain (analyze, costs off) select r.* from records r where r.user_id=(select auth.uid()) and (r.synced_at, r.kind||':'||r.id) > (now()-interval '1 day','') order by r.synced_at, r.kind||':'||r.id limit 500" | tee "$D/plan"
grep -q records_pull "$D/plan" && echo "ok: 500,000 rows, still an index lookup"
