# 3D Reference Camera, Drivetrain Physics & Collisions Reference

## 1. Fixed Reference Camera vs. Render Camera

Never unproject spawns, aiming rays, or waypoints from the active render `camera` if that camera applies screen-shake trauma, pointer parallax, or reactive FOV kicks—otherwise spawns drift out of the playable frustum.

```ts
// Init & Resize: keep gameCam locked to neutral base pose
gameCam.position.copy(CAM_BASE);
gameCam.lookAt(LOOK_BASE);
gameCam.aspect = width / height;
gameCam.fov = width < height ? 62 : 50;
gameCam.updateProjectionMatrix();
gameCam.updateMatrixWorld(true); // CRITICAL after any transform or resize

export function pointFromNDC(nx: number, ny: number, depth: number, out: THREE.Vector3): THREE.Vector3 {
  _scratchA.set(nx, ny, 0.5).unproject(gameCam).sub(gameCam.position).normalize();
  out.copy(gameCam.position).addScaledVector(_scratchA, depth);
  out.y = clamp(out.y, 2.6, 26);
  return out;
}
```

## 2. Arcade-Realistic 5-Gear Drivetrain & Flight Steering

### Torque / RPM Curve
Speed growth feels tense when acceleration tapers near `vMax` and drops momentarily during gear shifts:

```ts
const GEAR_RATIOS = [0, 260, 150, 106, 80, 64] as const;
const GEAR_TORQUE = [0, 1.25, 1.12, 1.0, 0.9, 0.8] as const;

if (car.shiftTimer > 0) {
  car.shiftTimer -= physicsDt;
  car.load = 0.15; // Power cut during shift
  car.mph = Math.max(0, car.mph - 2.5 * physicsDt);
} else {
  const acc = car.A0 * GEAR_TORQUE[car.gear] * (1 - Math.pow(car.mph / car.vMax, 2));
  car.mph += acc * physicsDt;
  car.load = clamp(acc / (car.A0 * 1.1), 0.2, 1.0);
}

car.rpm = 900 + car.mph * GEAR_RATIOS[car.gear];
if (car.rpm > 6300 && car.gear < 5 && car.shiftTimer <= 0) {
  car.gear += 1;
  car.shiftTimer = 0.2;
  car.rpm = 900 + car.mph * GEAR_RATIOS[car.gear];
  audio.triggerShift();
}
```

### Bounded Steering, Bank/Roll & Quaternion Slerp (Zero-GC)
```ts
_desired.copy(car.waypoint).sub(car.pos).normalize().multiplyScalar(worldSpeed);
_steer.copy(_desired).sub(car.vel);
const maxSteer = 9.0 * car.agility;
if (_steer.length() > maxSteer) _steer.setLength(maxSteer);

car.vel.addScaledVector(_steer, physicsDt);
car.vel.setLength(damp(car.vel.length(), worldSpeed, 3.0, physicsDt));
car.pos.addScaledVector(car.vel, physicsDt);

const yaw = Math.atan2(car.vel.x, car.vel.z);
const dYaw = wrapAngle(yaw - car.prevYaw);
car.prevYaw = yaw;
car.yawRate = damp(car.yawRate, dYaw / Math.max(physicsDt, 1e-4), 6.0, physicsDt);
car.bank = damp(car.bank, clamp(-car.yawRate * 0.32, -0.7, 0.7), 5.0, physicsDt);

_scratchObj.position.copy(car.pos);
_scratchObj.up.set(0, 1, 0);
_lookTarget.copy(car.pos).add(car.vel);
_scratchObj.lookAt(_lookTarget);
_scratchObj.rotateZ(car.bank);
car.quat.slerp(_scratchObj.quaternion, 1 - Math.exp(-10 * realDt));
```

## 3. Swept Segment Anti-Tunneling & Sustained Dwell Lock-On

- **Swept Segment Check:** Between frame pointer/projectile endpoints `(x1, y1)` and `(x2, y2)`, compute minimum distance to segment instead of point-in-circle at end position only.
- **Lock-On by Sustained Dwell:** Smooth reticle with `1 - Math.exp(-22 * realDt)`, charge `lock.progress` while hovering over target (retain 25% progress on quick target swap, decay at `2.4 * realDt` when off-target).
