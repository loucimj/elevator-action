// Screen
export const SCREEN_W = 256
export const SCREEN_H = 224
export const HUD_H = 16
export const VIEW_H = SCREEN_H - HUD_H

// Fixed timestep
export const TICK_HZ = 60
export const TICK_MS = 1000 / TICK_HZ

// Building geometry
export const FLOORS = 30 // floor 0 = roof, floors 1..30 inside, 30 = garage
export const FLOOR_H = 48
export const SLAB = 4
export const TOP = 64 // sky above the roof
export const WALL_L = 8
export const WALL_R = 248
export const WORLD_H = TOP + FLOORS * FLOOR_H + 40

// Elevator
export const CAR_W = 24
export const CAR_H = FLOOR_H
export const CAR_SPEED = 1
export const CAR_DWELL = 100
export const SHAFT_COLUMNS = [36, 76, 116, 156, 196]

// Ramps (stairs / escalators)
export const RAMP_SPAN = 48

// Doors
export const DOOR_W = 14
export const DOOR_H = 26

// Exit (garage)
export const EXIT_X = 222

// Physics
export const GRAVITY = 0.25
export const MAX_FALL = 4
export const JUMP_V = -3.7
export const WALK_SPEED = 1.1
export const STEP_UP = 5

// Bodies
export const BODY_W = 8
export const STAND_H = 20
export const CROUCH_H = 12

// Combat
export const PLAYER_BULLET_SPEED = 4
export const PLAYER_SHOT_COOLDOWN = 14
export const MAX_PLAYER_BULLETS = 3
export const DARK_TICKS = 300
export const RESPAWN_INVULN = 120
export const START_LIVES = 3
/**
 * Falls measured from the highest point (feet) to the landing. One floor
 * (48 px, even jumping into a shaft first) is survivable; two floors are not.
 */
export const FALL_DEATH_HEIGHT = 80
