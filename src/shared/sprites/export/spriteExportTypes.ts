export type SpriteImageFormat = "png" | "webp";

export interface SpriteImageExportOptions {
    readonly format: SpriteImageFormat;
    readonly quality: number;
}
