
export interface CameraController {
  update(deltaTime: number): void;
  dispose(): void;
  resetInteraction?(): void;
}
