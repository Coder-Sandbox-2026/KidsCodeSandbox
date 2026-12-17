/**
 * Type declarations injected into Monaco so createCube, print, etc. get
 * IntelliSense, hover docs, and parameter hints.
 */
import { DEBUG_GOLD_STAR_ENABLED } from '../debug/debugGoldStarConfig.js';

export const GAME_API_DTS = `
/** Options for creating a 3D shape. */
interface ShapeOptions {
  /** Position in the world, like [0, 3, -5] */
  position?: [number, number, number] | number[];
  /** Size in percent: 100 normal, 50 half, 200 double */
  scale?: [number, number, number] | number[] | number;
  /** Rotation in degrees, e.g. [0, 90, 0]. */
  rotation?: [number, number, number];
  /** CSS name ("red") or hex ("#ff0000") */
  color?: string;
  /** If true, the object falls and can be pushed */
  physics?: boolean;
  /**
   * If true, the object notices when something touches it.
   * This does not make it fall. Collectibles (coins, cake) default to true.
   */
  collision?: boolean;
  /** Suppress player collision events/native collection while keeping physical contact. */
  ignorePlayer?: boolean;
  mass?: number;
  name?: string;
  bounciness?: number;
  friction?: number;
  /** How many seconds the object stays before disappearing. */
  duration?: number;
}

interface LightShapeOptions extends ShapeOptions {
  /** Point-light brightness. Default 2; range 0 to 10. */
  lightIntensity?: number;
  /** Point-light reach. Default 8; above 0 and at most 30. */
  lightRadius?: number;
}

interface Point3 {
  x: number;
  y: number;
  z: number;
}

interface Vec3 extends Point3 {
  set(x: number, y: number, z: number): void;
}

interface ClickEvent {
  gameObject: GameObject;
  point: Vec3;
  distance: number;
  object: any;
}

interface PlayerSettings {
  walkSpeed?: number;
  jumpForce?: number;
  gravity?: number;
  airControl?: number;
  maxFallSpeed?: number;
  acceleration?: number;
  deceleration?: number;
  jumpCount?: number;
  movementEnabled?: boolean;
}

/** Shared identity for things in the game (shapes and the player). */
interface GameObjectLike {
  position: Vec3;
  name: string;
  /** True only for the active player. */
  isPlayer(): boolean;
  /**
   * Runs when this game object starts touching something.
   * other is the player, another object, or null for the ground / level.
   */
  onCollision(fn: (other: GameObjectLike | null) => void): this;
}

interface GameObject extends GameObjectLike {
  /** Rotation components in degrees. */
  rotation: Vec3;
  /** Scale components in percent: 100 is normal. */
  scale: Vec3;
  color: string;
  mass: number;
  set bounciness(value: number);
  set friction(value: number);
  /** True when this object falls and can be pushed */
  physicsEnabled: boolean;
  /** True when this object notices touches (even if it does not fall) */
  collisionEnabled: boolean;
  setColor(color: string): GameObject;
  /** Set scale percentages: 100 normal, 50 half, 200 double. */
  setScale(x: number, y?: number, z?: number): GameObject;
  /** Rotate in degrees */
  rotate(x: number, y: number, z: number): GameObject;
  /** Scale-independent velocity change: equal force gives equal acceleration at every scale. */
  move(direction: [number, number, number] | number[], force: number): GameObject;
  enablePhysics(opts?: { mass?: number; bounciness?: number; friction?: number }): GameObject;
  disablePhysics(): GameObject;
  setPhysics(opts: { enabled?: boolean; mass?: number; bounciness?: number; friction?: number } | boolean): GameObject;
  /** Notice when something touches this object, without making it fall */
  enableCollision(): GameObject;
  disableCollision(): GameObject;
  setCollision(opts: { enabled?: boolean } | boolean): GameObject;
  destroy(): void;
  onClick(fn: (event: ClickEvent) => void): GameObject;
}

interface LightGameObject extends GameObject {
  lightIntensity: number;
  lightRadius: number;
  setLightIntensity(value: number): LightGameObject;
  setLightRadius(value: number): LightGameObject;
}

interface GoldCoin extends GameObject {
  /** Spin speed multiplier: 0 stop, 0.5 half, 1 normal, 2 double. */
  getSpinRate(): number;
  setSpinRate(rate: number): this;
}

interface GoldStar extends GameObject {
  /** Y rotation in radians per frame; default 0.01 */
  getSpinRate(): number;
  setSpinRate(rate: number): this;
}

interface RedKey extends GameObject {}
interface GreenKey extends GameObject {}
interface YellowKey extends GameObject {}
interface BlueKey extends GameObject {}

/** A student-created, ordered route of NavMesh-checked world positions. */
interface WaypointSystem {
    /** Name captured from the variable assigned to createWaypoint(). */
    readonly displayName: string;
  /** Show or hide this route's markers, labels, lines, and direction arrows. */
  visible: boolean;
  /** Connect the final point back to the first. Defaults to false. */
  loop: boolean;
  /** Number of waypoints; read-only. */
  readonly count: number;
  /** Add a point using x, y, z coordinates or one [x, y, z] / { x, y, z } value. */
  addPoint(x: number, y: number, z: number): this;
  addPoint(position: [number, number, number] | number[] | Point3): this;
  /** Remove a one-based waypoint number. */
  removePoint(index: number): this;
  /** Remove all points while keeping this route. */
  clear(): this;
  /** Remove this waypoint system and its visuals. */
  destroy(): void;
}

interface StudentDrone {
  chase: boolean;
  attack: boolean;
  capture: boolean;
  /** Horizontal wander radius from the Drone's starting position. Default 10; 0 disables wandering. */
  range: number;
  /** Current autonomous mode. Read-only; use followWaypoint() or wander() to change it. */
  readonly movementMode: "wander" | "waypoint";
  /**
   * Follow a waypoint system created with createWaypoint().
   * @param idleFrequency Controls how often and how long the Drone rests, from 0 to 100.
   */
  followWaypoint(patrol: WaypointSystem, idleFrequency?: number): this;
  /** Resume wandering around the established origin. Pass true to request a new origin. */
  wander(resetOrigin?: boolean): this;
  destroy(): void;
}
interface DroneOptions {
  position?: [number, number, number] | number[] | Point3;
  chase?: boolean;
  attack?: boolean;
  capture?: boolean;
  range?: number;
  /** Patrol speed in world units per second. Default 2. */
  patrolSpeed?: number;
  /** Chase speed in world units per second. Default 3.5. */
  chaseSpeed?: number;
}

/** A student-safe handle for a physically grounded Horse NPC. */
interface StudentHorse {
  readonly name: string;
  /** Current world position in [x, y, z] component form. */
  readonly position: Point3;
  /** Enable player detection and ground navigation pursuit. Defaults to false. */
  chase: boolean;
  /** Current wandering or waypoint speed in world units per second (0–10). */
  patrolSpeed: number;
  /** Current pursuit speed in world units per second (0–15). */
  chaseSpeed: number;
  /** Horizontal wander destination radius, default 8; 0 disables wandering. */
  range: number;
  /** Configured autonomous mode, independent of temporary pursuit. */
  readonly movementMode: "wander" | "waypoint" | "idle";
  /** Resume wandering; true resets origin if safely grounded. */
  wander(resetOrigin?: boolean): this;
  /** Set the wander radius in world units. */
  setWanderRange(distance: number): this;
  /** Enable wandering or disable it without cancelling patrol or chase. */
  setWanderMode(enabled: boolean): this;
  /** Give the Horse a physical impulse. */
  move(direction: [number, number, number], force: number): this;
  /**
   * Follow a waypoint route, resting more often as idleFrequency rises from 0 to 100.
   * @param idleFrequency Controls how often and how long the Horse rests, from 0 to 100.
   */
  followWaypoint(patrol: WaypointSystem, idleFrequency?: number): this;
  /** Remove this Horse and its physics body. */
  destroy(): void;
}
interface HorseOptions {
  /** Horizontal wander radius, default 8; 0 disables wandering. */
  range?: number;
  /** Position in the world. Omit to spawn on nearby ground about 5 units ahead. */
  position?: [number, number, number] | number[] | Point3;
  /** Initial Y heading in degrees. Local +Z is forward; pitch and roll are fixed. */
  rotation?: [number, number, number];
  /** Enable detection and pursuit when the Horse is created. Defaults to false. */
  chase?: boolean;
  /** Patrol and wandering speed. Defaults to 2; allowed range 0–10. */
  patrolSpeed?: number;
  /** Pursuit speed. Defaults above patrolSpeed (normally 6); allowed range 0–15. */
  chaseSpeed?: number;
  name?: string;
  /** Seconds before automatic removal. */
  duration?: number;
}

interface Player extends GameObjectLike {
  isGrounded(): boolean;
  setSettings(settings: PlayerSettings): Player;
  getSettings(): PlayerSettings;
  setWalkSpeed(speed: number): Player;
  getWalkSpeed(): number;
  setJumpForce(force: number): Player;
  getJumpForce(): number;
  setGravity(gravity: number): Player;
  getGravity(): number;
  setAirControl(value: number): Player;
  getAirControl(): number;
  setMaxFallSpeed(speed: number): Player;
  getMaxFallSpeed(): number;
  setAcceleration(value: number): Player;
  getAcceleration(): number;
  setDeceleration(value: number): Player;
  getDeceleration(): number;
  setJumpCount(count: number): Player;
  getJumpCount(): number;
  setMovementEnabled(enabled: boolean): Player;
  getMovementEnabled(): boolean;
}

interface Door {
  /** Lock or unlock the door without moving it. */
  lockDoor(locked: boolean): Door;
}

interface PrintOptions {
  x?: number;
  y?: number;
  color?: string;
  size?: number;
  /** Seconds on screen. Default 10. Use 0 to keep forever. */
  duration?: number;
}

declare function createCube(options?: ShapeOptions): GameObject;
declare function createSphere(options?: ShapeOptions): GameObject;
declare function createCone(options?: ShapeOptions): GameObject;
declare function createCylinder(options?: ShapeOptions): GameObject;
/** Emissive cube with a shadow-free point light. Returns null after 10 active lights. Scale max: 500%. */
declare function createLightCube(options?: LightShapeOptions): LightGameObject | null;
/** Emissive sphere with a shadow-free point light. Returns null after 10 active lights. Scale max: 500%. */
declare function createLightSphere(options?: LightShapeOptions): LightGameObject | null;
/** Emissive cone with a shadow-free point light. Returns null after 10 active lights. Scale max: 500%. */
declare function createLightCone(options?: LightShapeOptions): LightGameObject | null;
/** Emissive cylinder with a shadow-free point light. Returns null after 10 active lights. Scale max: 500%. */
declare function createLightCylinder(options?: LightShapeOptions): LightGameObject | null;
declare function createPlane(options?: ShapeOptions): GameObject;
declare function createGoldCoin(options?: ShapeOptions): GoldCoin;
declare function findKeyRed(): RedKey | null;
declare function findKeyGreen(): GreenKey | null;
declare function findKeyYellow(): YellowKey | null;
declare function findKeyBlue(): BlueKey | null;
${DEBUG_GOLD_STAR_ENABLED ? `/** Development only: a gold star with pulsing glow and glitter. Collision defaults on; physics defaults off. */
declare function createGoldStar(options?: ShapeOptions): GoldStar;` : ''}
declare function createCake(options?: ShapeOptions): GameObject;
/** Create a visible route whose points are checked against the active NavMesh. */
declare function createWaypoint(): WaypointSystem;
declare function createDrone(options?: DroneOptions): StudentDrone | null;
declare function createHorse(options?: HorseOptions): StudentHorse | null;
/** Gets the red door in this level, or null if there isn't one. */
declare function findDoorRed(): Door | null;
declare function findDoorGreen(): Door | null;
declare function findDoorYellow(): Door | null;
declare function findDoorBlue(): Door | null;

interface ExplosionOptions {
  /** World position, like [0, 2, -8]. Skip this to play in front of you. */
  position?: [number, number, number] | number[] | Point3;
  /** How wide the blast is. Default 3. Max 10. */
  radius?: number;
  /** The total time in seconds before the explosion detonates. This includes particle convergence and energy charging. Set to 0 to explode immediately. */
  chargeDuration?: number;
  /** How strong the explosion is. Default 100. Set to 0 for no physical blast. */
  power?: number;
}

/**
 * Play the ember explosion effect.
 * With no arguments, it plays in front of the camera.
 * Pass a player or object to play it at that game object.
 */
interface ExplosionHandle {
  stop(): void;
  dispose(): void;
  pause(): void;
  resume(): void;
  setPosition(x: number, y: number, z: number): void;
  setPosition(position: [number, number, number]): void;
  isFinished(): boolean;
}

declare function playExplosion(options?: ExplosionOptions | GameObjectLike | Point3 | [number, number, number]): ExplosionHandle | null;

interface ThunderBoltOptions {
  /** Where the lightning strikes. Skip this to play in front of you. */
  position?: [number, number, number] | number[] | Point3;
  /** How many seconds the lightning stays active. Default 2; from 0 to 60. */
  duration?: number;
  /** Strength of each lightning impact. Default 100; use 0 for a visual-only effect. */
  power?: number;
}

interface ThunderBoltHandle {
  stop(): void;
  dispose(): void;
  pause(): void;
  resume(): void;
  setPosition(x: number, y: number, z: number): void;
  setPosition(position: [number, number, number]): void;
  isFinished(): boolean;
}

/** Play lightning at a position, object, or player. */
declare function playThunderBolt(options?: ThunderBoltOptions | GameObjectLike | Point3 | [number, number, number]): ThunderBoltHandle | null;

interface TornadoOptions {
  /** Where the tornado starts. Skip this to place it on the ground in front of you. */
  position?: [number, number, number] | number[] | Point3;
  /** Physical strength for the upcoming tornado physics. Default 100; use 0 for no strength. */
  power?: number;
  /** Tornado size and future area of influence. Default 1; range 0.05 to 10. */
  radius?: number;
}

interface TornadoHandle {
  stop(): void;
  dispose(): void;
  pause(): void;
  resume(): void;
  setPosition(x: number, y: number, z: number): void;
  setPosition(position: [number, number, number]): void;
  isFinished(): boolean;
}

/** Play the full Tornado effect at a position, object, or player. */
declare function playTornado(options?: TornadoOptions | GameObjectLike | Point3 | [number, number, number]): TornadoHandle | null;
declare function print(text: string | number, options?: PrintOptions): void;
declare function setText(id: string, text: string, options?: PrintOptions): void;
declare function clearText(): void;

declare function update(callback: (deltaTime: number) => void): void;
declare function onUpdate(callback: (deltaTime: number) => void): void;

declare function wait(ms: number): Promise<void>;
declare function random(min?: number, max?: number): number;
declare function distance(a: GameObjectLike | Point3, b: GameObjectLike | Point3): number;
declare function destroy(object: { destroy(): void }): void;
declare function findObject(name: string): GameObject | null;
declare function findPlayer(): Player;
declare function getPlayerPosition(): [number, number, number];
declare function setPlayerPosition(position: [number, number, number]): void;
declare function getPlayerDirection(): [number, number, number];
declare function getPlayerLookDirection(): [number, number, number];
declare function setPlayerDirection(direction: [number, number, number]): void;

declare function isKeyDown(key: string): boolean;
declare function onKeyDown(key: string, callback: () => void): void;
declare function onKeyPressed(key: string, callback: () => void): void;
declare function onKeyReleased(key: string, callback: () => void): void;

/** Simple, safe console methods for the in-game Console panel. */
interface Console {
  log(...args: any[]): void;
  info(...args: any[]): void;
  debug(...args: any[]): void;
  warn(...args: any[]): void;
  error(...args: any[]): void;
  clear(): void;
  assert(ok: any, ...args: any[]): void;
  table(data: any): void;
  time(label?: string): void;
  timeLog(label?: string, ...args: any[]): void;
  timeEnd(label?: string): void;
  count(label?: string): void;
  countReset(label?: string): void;
  group(...args: any[]): void;
  groupCollapsed(...args: any[]): void;
  groupEnd(): void;
}

declare var console: Console;
`;
