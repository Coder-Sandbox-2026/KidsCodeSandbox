import * as THREE from 'three';

export const DRONE_HEAD_TRACKING_CONFIG = Object.freeze({
  maximumUpwardPitchDegrees: 60,
  maximumDownwardPitchDegrees: 60,
  trackingRotationSpeedDegreesPerSecond: 240,
  returnToNeutralSpeedDegreesPerSecond: 360,
  neutralPitchDegrees: 0,
  angularDeadZoneDegrees: 0.5,
  debug: false,
});

export const DRONE_MUZZLE_FORWARD_OFFSET = 0.05;

function authoredName(object) {
  return String(object?.userData?.name ?? object?.name ?? '').trim().toLowerCase();
}

function findNamed(root, name) {
  let result = null;
  root?.traverse?.(object => {
    if (!result && authoredName(object) === name.toLowerCase()) result = object;
  });
  return result;
}

function isAncestor(ancestor, object) {
  let current = object?.parent;
  while (current) {
    if (current === ancestor) return true;
    current = current.parent;
  }
  return false;
}

/** Visual-only head articulation shared by every DroneController instance. */
export class DroneHeadTracking {
  constructor(root, config = DRONE_HEAD_TRACKING_CONFIG) {
    this.root = root;
    this.config = { ...DRONE_HEAD_TRACKING_CONFIG, ...config };
    this.pivot = null;
    this.head = null;
    this.camera = null;
    this.sides = null;
    this.muzzle = null;
    this.pitchDegrees = this.config.neutralPitchDegrees;
    this.desiredPitchDegrees = this.config.neutralPitchDegrees;
    this.targetPitchDegrees = this.config.neutralPitchDegrees;
    this.tracking = false;
    this.returningToNeutral = false;
    this.atPitchLimit = false;
    this.enabled = false;
    this._rootWorldQuaternion = new THREE.Quaternion();
    this._inverseRootWorldQuaternion = new THREE.Quaternion();
    this._pivotWorldPosition = new THREE.Vector3();
    this._targetWorldPosition = new THREE.Vector3();
    this._directionLocal = new THREE.Vector3();
    this._meshBox = new THREE.Box3();
    this._localBox = new THREE.Box3();
    this._inverseRootWorld = new THREE.Matrix4();
    this._relativeRootMatrix = new THREE.Matrix4();
    this._cameraWorldQuaternion = new THREE.Quaternion();
    this._cameraForward = new THREE.Vector3();
    this._cameraWorldPosition = new THREE.Vector3();
    this._cameraLocalCenter = new THREE.Vector3();
    this._cameraLocalBounds = new THREE.Box3();
    this._cameraWorldInverse = new THREE.Matrix4();
    this._cameraRelativeMatrix = new THREE.Matrix4();
    this._initialize();
  }

  _initialize() {
    const root = this.root;
    this.head = findNamed(root, 'DroneHead');
    this.camera = findNamed(root, 'drone-camera');
    this.sides = findNamed(root, 'DroneSides');
    if (!this.head || !this.camera) {
      console.warn('[DroneHeadTracking] Drone model is missing DroneHead or drone-camera; articulation disabled.', {
        root: root?.name ?? '(unnamed)',
        hasHead: Boolean(this.head),
        hasCamera: Boolean(this.camera),
      });
      return;
    }
    root.updateMatrixWorld(true);
    this._cameraLocalBounds.makeEmpty();
    this._cameraWorldInverse.copy(this.camera.matrixWorld).invert();
    this.camera.traverse(object => {
      if (!object.isMesh || !object.geometry) return;
      object.geometry.computeBoundingBox?.();
      if (!object.geometry.boundingBox) return;
      this._cameraRelativeMatrix.multiplyMatrices(this._cameraWorldInverse, object.matrixWorld);
      this._meshBox.copy(object.geometry.boundingBox).applyMatrix4(this._cameraRelativeMatrix);
      this._cameraLocalBounds.union(this._meshBox);
    });
    if (!this._cameraLocalBounds.isEmpty()) this._cameraLocalBounds.getCenter(this._cameraLocalCenter);
    // If the camera already rides inside the head, it follows automatically;
    // reparenting it separately would apply pitch twice.
    const cameraAlreadyFollowsHead = isAncestor(this.head, this.camera);

    this._localBox.makeEmpty();
    this._inverseRootWorld.copy(root.matrixWorld).invert();
    this.head.traverse(object => {
      if (!object.isMesh || !object.geometry) return;
      object.geometry.computeBoundingBox?.();
      if (!object.geometry.boundingBox) return;
      this._relativeRootMatrix.multiplyMatrices(this._inverseRootWorld, object.matrixWorld);
      this._meshBox.copy(object.geometry.boundingBox).applyMatrix4(this._relativeRootMatrix);
      this._localBox.union(this._meshBox);
    });
    if (this._localBox.isEmpty()) {
      // Named GLTF meshes may not expose geometry in small test or legacy
      // models. Their authored node origin is still a safe neutral pivot.
      this._localBox.setFromPoints([this.head.getWorldPosition(new THREE.Vector3())]);
    }
    const pivotPosition = this._localBox.getCenter(new THREE.Vector3());

    this.pivot = new THREE.Group();
    this.pivot.name = 'DroneHeadPitchPivot';
    root.add(this.pivot);
    this.pivot.position.copy(pivotPosition);
    root.updateMatrixWorld(true);
    this.pivot.attach(this.head);
    if (!cameraAlreadyFollowsHead) this.pivot.attach(this.camera);
    this.muzzle = new THREE.Object3D();
    this.muzzle.name = 'DroneLaserMuzzle';
    const cameraCenter = this._cameraLocalBounds.isEmpty()
      ? this._cameraLocalCenter.set(0, 0, 0)
      : this._cameraLocalBounds.getCenter(this._cameraLocalCenter);
    this.muzzle.position.set(
      cameraCenter.x,
      cameraCenter.y,
      (this._cameraLocalBounds.isEmpty() ? 0 : this._cameraLocalBounds.max.z)
        + DRONE_MUZZLE_FORWARD_OFFSET,
    );
    this.camera.add(this.muzzle);
    this.enabled = true;
  }

  getMuzzleWorldPose(position, direction) {
    if (!this.enabled || !this.muzzle) return false;
    this.muzzle.getWorldPosition(position);
    this.muzzle.getWorldDirection(direction);
    return direction.lengthSq() > 1e-10;
  }

  update(dt, targetPosition = null, activelyTracking = false, suspended = false) {
    if (!this.enabled || !this.pivot) return;
    const safeDt = Math.max(0, Number(dt) || 0);
    this.tracking = Boolean(activelyTracking && targetPosition && !suspended);
    this.returningToNeutral = !this.tracking
      && Math.abs(this.pitchDegrees - this.config.neutralPitchDegrees) > 1e-5;
    this.desiredPitchDegrees = this.config.neutralPitchDegrees;
    if (!this.tracking && !this.returningToNeutral) {
      this.targetPitchDegrees = this.config.neutralPitchDegrees;
      this.atPitchLimit = false;
      return;
    }

    if (this.tracking) {
      this.root.updateMatrixWorld(true);
      this.pivot.getWorldPosition(this._pivotWorldPosition);
      this._targetWorldPosition.copy(targetPosition);
      this._directionLocal.copy(this._targetWorldPosition).sub(this._pivotWorldPosition);
      this.root.getWorldQuaternion(this._rootWorldQuaternion);
      this._inverseRootWorldQuaternion.copy(this._rootWorldQuaternion).invert();
      this._directionLocal.applyQuaternion(this._inverseRootWorldQuaternion);
      const horizontalDistance = Math.hypot(this._directionLocal.x, this._directionLocal.z);
      if (horizontalDistance > 1e-8 || Math.abs(this._directionLocal.y) > 1e-8) {
        this.desiredPitchDegrees = THREE.MathUtils.radToDeg(
          Math.atan2(this._directionLocal.y, Math.max(horizontalDistance, 1e-8)),
        );
      }
    }

    const upLimit = Math.max(0, Number(this.config.maximumUpwardPitchDegrees) || 0);
    const downLimit = Math.max(0, Number(this.config.maximumDownwardPitchDegrees) || 0);
    this.targetPitchDegrees = THREE.MathUtils.clamp(
      this.desiredPitchDegrees,
      this.config.neutralPitchDegrees - downLimit,
      this.config.neutralPitchDegrees + upLimit,
    );
    this.atPitchLimit = this.tracking && (
      Math.abs(this.targetPitchDegrees - this.desiredPitchDegrees) > 1e-5
      || Math.abs(this.targetPitchDegrees - (this.config.neutralPitchDegrees + upLimit)) < 1e-5
      || Math.abs(this.targetPitchDegrees - (this.config.neutralPitchDegrees - downLimit)) < 1e-5
    );

    const delta = this.targetPitchDegrees - this.pitchDegrees;
    const deadZone = Math.max(0, Number(this.config.angularDeadZoneDegrees) || 0);
    if (Math.abs(delta) <= deadZone) {
      this.pitchDegrees = this.targetPitchDegrees;
    } else if (safeDt > 0) {
      const speed = this.tracking
        ? this.config.trackingRotationSpeedDegreesPerSecond
        : this.config.returnToNeutralSpeedDegreesPerSecond;
      const maxStep = Math.max(0, Number(speed) || 0) * safeDt;
      this.pitchDegrees += Math.sign(delta) * Math.min(Math.abs(delta), maxStep);
    }
    this.pivot.rotation.x = -THREE.MathUtils.degToRad(this.pitchDegrees);
    this.returningToNeutral = !this.tracking
      && Math.abs(this.pitchDegrees - this.config.neutralPitchDegrees) > 1e-5;
    if (Math.abs(this.pitchDegrees - this.config.neutralPitchDegrees) <= 1e-5
      && !this.tracking) this.pivot.rotation.x = 0;
  }

  getDiagnostics() {
    if (!this.enabled || !this.pivot) return { enabled: false };
    this.root.updateMatrixWorld(true);
    this.pivot.getWorldPosition(this._pivotWorldPosition);
    this._cameraWorldPosition.copy(this._cameraLocalCenter).applyMatrix4(this.camera.matrixWorld);
    this.camera.getWorldQuaternion(this._cameraWorldQuaternion);
    this._cameraForward.set(0, 0, 1).applyQuaternion(this._cameraWorldQuaternion).normalize();
    return {
      enabled: true,
      currentPitchDegrees: this.pitchDegrees,
      desiredPitchDegrees: this.desiredPitchDegrees,
      clampedTargetPitchDegrees: this.targetPitchDegrees,
      activelyTracking: this.tracking,
      returningToNeutral: this.returningToNeutral,
      pitchLimitReached: this.atPitchLimit,
      pivotWorldPosition: this._pivotWorldPosition.toArray(),
      cameraWorldPosition: this._cameraWorldPosition.toArray(),
      cameraWorldForward: this._cameraForward.toArray(),
    };
  }

  dispose() {
    this.root = null;
    this.pivot = this.head = this.camera = this.sides = this.muzzle = null;
    this.enabled = false;
  }
}
