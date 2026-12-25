import { Component, type ReactNode } from 'react';
import { setUI } from '../state';

/** If the 3D scene throws, the page carries on with stills instead of going blank. */
export class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.error('3D scene stopped, showing stills', e); setUI({ webgl: false, mode: 'film' }); }
  render() { return this.state.failed ? null : this.props.children; }
}
