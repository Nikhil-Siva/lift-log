import { Component, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { boot } from './lib/sync';
import { watchForUpdates } from './lib/update';
import './styles.css';

class Guard extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false }; static getDerivedStateFromError() { return { bad: true }; }
  render() { return this.state.bad ? <div className="onb"><div className="col gap20" style={{ alignContent: 'center' }}><h1>Something broke</h1><p>Your workouts are safe on this device.</p><button className="btn" onClick={() => { location.hash = 'today'; location.reload(); }}>Reload</button></div></div> : this.props.children; }
}
createRoot(document.getElementById('root')!).render(<Guard><App /></Guard>);
boot().catch((e) => console.error('Sync start failed', e));
void watchForUpdates();
