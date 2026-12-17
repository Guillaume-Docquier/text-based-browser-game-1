import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { z } from "zod"
import { createDb } from "#lib/db/createDb.ts"
import { parseEnv } from "#lib/parseEnv.ts"

const env = parseEnv({ schema: z.object({ DATABASE_URL: z.string().min(1) }) })
const outputDirectory = path.resolve(import.meta.dirname, "../../../../generated")
const outputFile = path.join(outputDirectory, "turn-processing.csv")

const db = createDb({ databaseUrl: env.DATABASE_URL })
try {
  const { fields, rows } = await db.$client.query<unknown[]>({
    rowMode: "array",
    text: `
      SELECT
        game_id,
        turn,
        to_char(processing_started_at, 'YYYY-MM-DD HH24:MI:SS.MS') AS started,
        to_char(processing_ended_at, 'YYYY-MM-DD HH24:MI:SS.MS') AS ended,
        (extract(epoch FROM (processing_ended_at - processing_started_at)) * 1000)::bigint AS duration_ms
      FROM turns_processing
      WHERE processing_started_at IS NOT NULL AND processing_ended_at IS NOT NULL
      ORDER BY game_id, turn
    `,
  })

  // CONSTRAINT: The query returns only integers and fixed-format timestamps, so no field needs CSV escaping.
  const header = fields.map((field) => field.name).join(",")
  const lines = rows.map((row) => row.join(","))
  await mkdir(outputDirectory, { recursive: true })
  await writeFile(outputFile, [header, ...lines, ""].join("\r\n"))
  console.log(`Exported ${rows.length} completed turns to ${outputFile}`)
} finally {
  await db.$client.end()
}
