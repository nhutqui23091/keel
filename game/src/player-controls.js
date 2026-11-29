// Player controls for KEEL: orbit camera around the island with mouse drag + wheel zoom.
import * as THREE from '../vendor/three.module.min.js';

export function createPlayerControls(camera, dom) {
  const state = { theta: 0.8, phi: 0.6, radius: 18, dragging: false, lastX: 0, lastY: 0 };
  dom.addEventListener('mousedown', e => { state.dragging = true; state.lastX = e.clientX; state.lastY = e.clientY; });
  window.addEventListener('mouseup', () => { state.dragging = false; });
  window.addEventListener('mousemove', e => {
    if (!state.dragging) return;
    const dx = e.clientX - state.lastX; const dy = e.clientY - state.lastY;
    state.theta -= dx * 0.005; state.phi = Math.max(0.1, Math.min(1.4, state.phi + dy * 0.005));
    state.lastX = e.clientX; state.lastY = e.clientY;
  });
  dom.addEventListener('wheel', e => { e.preventDefault(); state.radius = Math.max(6, Math.min(45, state.radius + e.deltaY * 0.03)); }, { passive: false });
  function update() {
    const sp = Math.sin(state.phi), cp = Math.cos(state.phi);
    camera.position.set(
      state.radius * sp * Math.sin(state.theta),
      state.radius * cp + 4,
      state.radius * sp * Math.cos(state.theta)
    );
    camera.lookAt(0, 2, 0);
  }
  return { update, state };
}