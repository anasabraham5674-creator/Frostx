'use client';

import { useThree } from '@react-three/fiber';
import { useEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';

/**
 * Pointer, wheel and keyboard orbit controls for the scenes on this site.
 *
 * Hand-written rather than pulled from drei because these models are
 * illustrations on a scrolling page: the ambient camera drift has to stand
 * down the moment a visitor grabs the scene, and page scrolling must never be
 * hijacked — zoom asks for Ctrl/⌘ with the wheel, or a pinch on touch.
 */

/** Camera stays above the ground plane and never looks straight down by default. */
const MIN_POLAR = 0.24;
const MAX_POLAR = 1.44;

const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));

export interface OrbitControlsOptions {
  /** Point the camera orbits and looks at. */
  target?: [number, number, number];
  minDistance?: number;
  maxDistance?: number;
  rotateSpeed?: number;
  zoomSpeed?: number;
  /** Lowest/highest polar angle (radians from straight up). Defaults keep the camera off the top. */
  minPolar?: number;
  maxPolar?: number;
  /** Announced to assistive technology; the canvas is made focusable. */
  label?: string;
  /** Share the engaged flag with other animated parts of the scene. */
  engagedRef?: RefObject<boolean>;
}

export interface OrbitControlsHandle {
  /** True once the visitor has taken the camera; idle motion should stand down. */
  engaged: RefObject<boolean>;
  /** Put the camera back where it started and give it back to the idle motion. */
  reset: () => void;
}

export function useOrbitControls({
  target = [0, 0, 0],
  minDistance = 3,
  maxDistance = 18,
  rotateSpeed = 1,
  zoomSpeed = 1,
  minPolar = MIN_POLAR,
  maxPolar = MAX_POLAR,
  label,
  engagedRef,
}: OrbitControlsOptions = {}): OrbitControlsHandle {
  const { camera, gl, invalidate } = useThree();
  const own = useRef(false);
  const engaged = engagedRef ?? own;
  const resetRef = useRef<() => void>(() => {});

  // Listeners bind once and read the latest props from here.
  const config = useRef({ target, minDistance, maxDistance, rotateSpeed, zoomSpeed, minPolar, maxPolar, label });
  config.current = { target, minDistance, maxDistance, rotateSpeed, zoomSpeed, minPolar, maxPolar, label };

  useEffect(() => {
    const el = gl.domElement;
    const focus = new THREE.Vector3();
    const offset = new THREE.Vector3();
    const home = new THREE.Spherical();
    const view = { radius: 0, phi: 0, theta: 0 };

    const pivot = () => {
      const [x, y, z] = config.current.target;
      return focus.set(x, y, z);
    };

    /** Read the camera back into spherical terms, so a gesture starts where it is. */
    const syncFromCamera = (asHome: boolean) => {
      offset.copy(camera.position).sub(pivot());
      const spherical = new THREE.Spherical().setFromVector3(offset);
      view.radius = spherical.radius;
      view.phi = spherical.phi;
      view.theta = spherical.theta;
      if (asHome) home.copy(spherical);
    };

    const apply = () => {
      offset.setFromSphericalCoords(view.radius, view.phi, view.theta);
      camera.position.copy(pivot()).add(offset);
      camera.lookAt(pivot());
      invalidate();
    };

    const resetView = () => {
      view.radius = home.radius;
      view.phi = home.phi;
      view.theta = home.theta;
      engaged.current = false;
      apply();
    };
    resetRef.current = resetView;

    syncFromCamera(true);

    const restore = {
      cursor: el.style.cursor,
      touchAction: el.style.touchAction,
      tabIndex: el.getAttribute('tabindex'),
      role: el.getAttribute('role'),
      ariaLabel: el.getAttribute('aria-label'),
    };

    el.style.touchAction = 'pan-y';
    el.style.cursor = 'grab';
    if (!el.hasAttribute('tabindex')) el.tabIndex = 0;
    el.setAttribute('role', 'application');

    const label = config.current.label;
    if (label) el.setAttribute('aria-label', label);

    const pointers = new Map<number, { x: number; y: number }>();
    let dragging: number | null = null;
    let pinch = { distance: 0, radius: 0 };

    /** Freeze idle motion the first time the visitor takes the camera. */
    const engage = () => {
      if (!engaged.current) {
        engaged.current = true;
        syncFromCamera(false);
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      try {
        el.setPointerCapture(event.pointerId);
      } catch {
        // Capture is best-effort; the drag still works without it.
      }

      if (pointers.size === 1) {
        dragging = event.pointerId;
        engage();
        el.style.cursor = 'grabbing';
      }

      if (pointers.size === 2) {
        const [a, b] = Array.from(pointers.values());
        pinch = { distance: Math.hypot(a.x - b.x, a.y - b.y) || 1, radius: view.radius };
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      const point = pointers.get(event.pointerId);
      if (!point) return;

      const dx = event.clientX - point.x;
      const dy = event.clientY - point.y;
      point.x = event.clientX;
      point.y = event.clientY;

      const { rotateSpeed: speed, minDistance, maxDistance } = config.current;

      if (pointers.size >= 2) {
        const [a, b] = Array.from(pointers.values());
        const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        if (pinch.distance > 0) {
          view.radius = clamp(pinch.radius * (pinch.distance / distance), minDistance, maxDistance);
          apply();
        }
        return;
      }

      if (event.pointerId !== dragging) return;

      const sensitivity = 0.006 * speed;
      view.theta -= dx * sensitivity;
      view.phi = clamp(view.phi - dy * sensitivity, config.current.minPolar, config.current.maxPolar);
      apply();
    };

    const onPointerUp = (event: PointerEvent) => {
      pointers.delete(event.pointerId);
      if (pointers.size < 2) pinch.distance = 0;
      if (dragging === event.pointerId) dragging = null;
      if (pointers.size === 0) el.style.cursor = 'grab';
    };

    const onWheel = (event: WheelEvent) => {
      // A plain wheel keeps scrolling the page; zoom is an explicit gesture.
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      engage();
      const { zoomSpeed: speed, minDistance, maxDistance } = config.current;
      view.radius = clamp(
        view.radius * Math.exp(event.deltaY * 0.0015 * speed),
        minDistance,
        maxDistance,
      );
      apply();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const {
        rotateSpeed: speed,
        zoomSpeed: zoom,
        minDistance,
        maxDistance,
        minPolar: lowPolar,
        maxPolar: highPolar,
      } = config.current;
      const step = 0.12 * speed;

      switch (event.key) {
        case 'ArrowLeft':
          view.theta += step;
          break;
        case 'ArrowRight':
          view.theta -= step;
          break;
        case 'ArrowUp':
          view.phi = clamp(view.phi - step, lowPolar, highPolar);
          break;
        case 'ArrowDown':
          view.phi = clamp(view.phi + step, lowPolar, highPolar);
          break;
        case '+':
        case '=':
          view.radius = clamp(view.radius / (1 + 0.12 * zoom), minDistance, maxDistance);
          break;
        case '-':
        case '_':
          view.radius = clamp(view.radius * (1 + 0.12 * zoom), minDistance, maxDistance);
          break;
        case 'Home':
        case 'r':
        case 'R':
          event.preventDefault();
          resetView();
          return;
        default:
          return;
      }

      event.preventDefault();
      engage();
      apply();
    };

    const onDoubleClick = () => resetView();

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', onPointerUp);
    el.addEventListener('pointercancel', onPointerUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('keydown', onKeyDown);
    el.addEventListener('dblclick', onDoubleClick);

    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('pointercancel', onPointerUp);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('keydown', onKeyDown);
      el.removeEventListener('dblclick', onDoubleClick);

      el.style.cursor = restore.cursor;
      el.style.touchAction = restore.touchAction;
      if (restore.tabIndex === null) el.removeAttribute('tabindex');
      else el.setAttribute('tabindex', restore.tabIndex);
      if (restore.role === null) el.removeAttribute('role');
      else el.setAttribute('role', restore.role);
      if (restore.ariaLabel === null) el.removeAttribute('aria-label');
      else el.setAttribute('aria-label', restore.ariaLabel);

      resetRef.current = () => {};
    };
  }, [camera, gl, invalidate, label]);

  return {
    engaged,
    reset: () => resetRef.current(),
  };
}
