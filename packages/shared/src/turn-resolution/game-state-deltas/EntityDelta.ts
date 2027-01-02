export type EntityDelta<Entity extends { id: unknown }, Properties extends Exclude<keyof Entity, "id">> = Pick<Entity, "id"> & {
  -readonly [Key in Properties]?: Entity[Key]
}
