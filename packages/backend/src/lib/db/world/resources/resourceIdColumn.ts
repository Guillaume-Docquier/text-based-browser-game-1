import { uuid } from "drizzle-orm/pg-core"
import type { ResourceId } from "shared/domain/world/resources/ResourceId.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let Drizzle infer the column builder type
export const resourceIdColumn = (name: string) => uuid(name).$type<ResourceId>()
