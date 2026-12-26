(function (global) {
  'use strict';

  const OrbitalLab = (global.OrbitalLab = global.OrbitalLab || {});

  /**
   * 轻量阻尼球面轨道控制器（替代未打包进 three.min.js 的 OrbitControls）
   * 支持鼠标旋转/平移/滚轮缩放、触控单指旋转/双指缩放、平滑飞往目标视角与低速自动旋转
   */
  class OrbitController {
    constructor(camera, domElement, options) {
      const opts = options || {};
      this.camera = camera;
      this.domElement = domElement;
      this.THREE = global.THREE;

      this.target = new this.THREE.Vector3(0, 0, 0);
      this.desiredTarget = new this.THREE.Vector3(0, 0, 0);

      // 球坐标: theta 为水平方位角, phi 为极角(相对 +Y 轴)
      this.theta = opts.theta !== undefined ? opts.theta : 0.78;
      this.phi = opts.phi !== undefined ? opts.phi : 1.12;
      this.radius = opts.radius !== undefined ? opts.radius : 13.5;

      this.desiredTheta = this.theta;
      this.desiredPhi = this.phi;
      this.desiredRadius = this.radius;

      this.minRadius = opts.minRadius || 3.5;
      this.maxRadius = opts.maxRadius || 32;
      this.minPhi = 0.08;
      this.maxPhi = Math.PI - 0.08;
      this.damping = 0.11;
      this.autoRotate = false;
      this.autoRotateSpeed = 0.22; // rad/s

      this.defaultState = {
        theta: this.theta,
        phi: this.phi,
        radius: this.radius,
        target: [0, 0, 0]
      };

      this._isDragging = false;
      this._isPanning = false;
      this._lastX = 0;
      this._lastY = 0;
      this._pointers = new Map();
      this._lastPinchDist = null;
      this._userInteractedAt = 0;

      this._onPointerDown = this._handlePointerDown.bind(this);
      this._onPointerMove = this._handlePointerMove.bind(this);
      this._onPointerUp = this._handlePointerUp.bind(this);
      this._onWheel = this._handleWheel.bind(this);
      this._onContextMenu = (e) => e.preventDefault();
      this._onDoubleClick = () => this.reset();

      this._bindEvents();
      this.applyCameraImmediate();
    }

    _bindEvents() {
      const el = this.domElement;
      el.addEventListener('pointerdown', this._onPointerDown);
      window.addEventListener('pointermove', this._onPointerMove);
      window.addEventListener('pointerup', this._onPointerUp);
      window.addEventListener('pointercancel', this._onPointerUp);
      el.addEventListener('wheel', this._onWheel, { passive: false });
      el.addEventListener('contextmenu', this._onContextMenu);
      el.addEventListener('dblclick', this._onDoubleClick);
    }

    dispose() {
      const el = this.domElement;
      el.removeEventListener('pointerdown', this._onPointerDown);
      window.removeEventListener('pointermove', this._onPointerMove);
      window.removeEventListener('pointerup', this._onPointerUp);
      window.removeEventListener('pointercancel', this._onPointerUp);
      el.removeEventListener('wheel', this._onWheel);
      el.removeEventListener('contextmenu', this._onContextMenu);
      el.removeEventListener('dblclick', this._onDoubleClick);
    }

    _handlePointerDown(e) {
      this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this._pointers.size === 1) {
        this._isDragging = true;
        this._isPanning = e.button === 2 || e.shiftKey;
        this._lastX = e.clientX;
        this._lastY = e.clientY;
        this.domElement.style.cursor = this._isPanning ? 'move' : 'grabbing';
      } else if (this._pointers.size === 2) {
        this._isDragging = false;
        const pts = Array.from(this._pointers.values());
        this._lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
      this._userInteractedAt = performance.now();
    }

    _handlePointerMove(e) {
      if (this._pointers.has(e.pointerId)) this.manualView = true;
      if (!this._pointers.has(e.pointerId)) return;
      this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this._pointers.size === 2) {
        const pts = Array.from(this._pointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this._lastPinchDist !== null && dist > 1) {
          const factor = this._lastPinchDist / dist;
          this.desiredRadius = Math.max(this.minRadius, Math.min(this.maxRadius, this.desiredRadius * factor));
        }
        this._lastPinchDist = dist;
        return;
      }

      if (!this._isDragging) return;
      const dx = e.clientX - this._lastX;
      const dy = e.clientY - this._lastY;
      this._lastX = e.clientX;
      this._lastY = e.clientY;

      if (this._isPanning) {
        const panScale = this.radius * 0.0016;
        const right = new this.THREE.Vector3();
        const up = new this.THREE.Vector3();
        this.camera.matrix.extractBasis(right, up, new this.THREE.Vector3());
        this.desiredTarget.addScaledVector(right, -dx * panScale);
        this.desiredTarget.addScaledVector(up, dy * panScale);
      } else {
        this.desiredTheta -= dx * 0.0075;
        this.desiredPhi = Math.max(this.minPhi, Math.min(this.maxPhi, this.desiredPhi - dy * 0.0075));
      }
      this._userInteractedAt = performance.now();
    }

    _handlePointerUp(e) {
      this._pointers.delete(e.pointerId);
      if (this._pointers.size < 2) {
        this._lastPinchDist = null;
      }
      if (this._pointers.size === 0) {
        this._isDragging = false;
        this._isPanning = false;
        this.domElement.style.cursor = 'grab';
      }
    }

    _handleWheel(e) {
      this.manualView = true;
      e.preventDefault();
      const delta = Math.sign(e.deltaY) * Math.min(180, Math.abs(e.deltaY));
      const factor = Math.pow(1.0016, delta);
      this.desiredRadius = Math.max(this.minRadius, Math.min(this.maxRadius, this.desiredRadius * factor));
      this._userInteractedAt = performance.now();
    }

    animateTo(theta, phi, radius, targetArr) {
      this.manualView = false;
      this.onFrameRequested?.();
      if (theta !== undefined) this.desiredTheta = theta;
      if (phi !== undefined) this.desiredPhi = Math.max(this.minPhi, Math.min(this.maxPhi, phi));
      if (radius !== undefined) this.desiredRadius = Math.max(this.minRadius, Math.min(this.maxRadius, radius));
      if (targetArr) {
        this.desiredTarget.set(targetArr[0], targetArr[1], targetArr[2]);
      }
    }

    setDefaultState(theta, phi, radius, targetArr) {
      this.defaultState = {
        theta,
        phi,
        radius,
        target: targetArr || [0, 0, 0]
      };
    }

    reset() {
      const d = this.defaultState;
      this.animateTo(d.theta, d.phi, d.radius, d.target);
    }

    update(dt) {
      if (this.autoRotate && !this._isDragging && performance.now() - this._userInteractedAt > 1800) {
        this.desiredTheta += this.autoRotateSpeed * dt;
      }

      const k = 1 - Math.exp(-this.damping * 60 * Math.min(dt, 0.05));
      this.theta += (this.desiredTheta - this.theta) * k;
      this.phi += (this.desiredPhi - this.phi) * k;
      this.radius += (this.desiredRadius - this.radius) * k;
      this.target.lerp(this.desiredTarget, k);

      this.applyCameraImmediate();
    }

    applyCameraImmediate() {
      const sinPhi = Math.sin(this.phi);
      const x = this.target.x + this.radius * sinPhi * Math.sin(this.theta);
      const y = this.target.y + this.radius * Math.cos(this.phi);
      const z = this.target.z + this.radius * sinPhi * Math.cos(this.theta);
      this.camera.position.set(x, y, z);
      this.camera.lookAt(this.target);
    }
  }

  OrbitalLab.OrbitController = OrbitController;
  const ChemLab = (global.ChemLab = global.ChemLab || {});
  ChemLab.OrbitController = OrbitController;
})(window);
