import { Distance, Logger, noop, UnitOfDistance } from "@guillaume-docquier/tools-ts"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { type PropsWithChildren, type ReactElement, useState } from "react"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { createStarSystemStub } from "shared/domain/world/StarSystem.stub.ts"
import { StarSystemSchema } from "shared/domain/world/StarSystem.ts"
import { createBackendApiClient } from "@/lib/api/BackendApiClient.ts"
import { BackendApiClientProvider } from "@/lib/api/BackendApiClientContext.tsx"
import { createPlayGameContextStub } from "../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import { GalaxyPage } from "./GalaxyPage.tsx"

const context = createPlayGameContextStub({
  galaxy: {
    systems: [
      StarSystemSchema.parse(
        createStarSystemStub({
          star: createStarStub({ id: "00000000-0000-4000-8000-000000000003", name: "Sol", x: 30, y: 40 }),
          planets: [
            createPlanetStub({
              id: "00000000-0000-4000-8000-000000000004",
              name: "Terra",
              area: 6,
              x: 30 + Distance.in(Distance.create(5, UnitOfDistance.ASTRONOMICAL_UNITS), UnitOfDistance.LIGHT_YEARS),
              y: 40,
            }),
          ],
        }),
      ),
    ],
  },
})

function GalaxyStoryProviders({ children }: PropsWithChildren): ReactElement {
  const [queryClient] = useState(() => new QueryClient())
  const [backendApiClient] = useState(() =>
    createBackendApiClient({ baseUrl: "http://localhost", queryClient, logger: Logger.get(), isDevelopment: false }),
  )
  return (
    <QueryClientProvider client={queryClient}>
      <BackendApiClientProvider backendApiClient={backendApiClient}>{children}</BackendApiClientProvider>
    </QueryClientProvider>
  )
}

const meta = {
  title: "Application/Galaxy Page",
  component: GalaxyPage,
  args: { planetId: undefined, onChangePlanet: noop },
  render: function InteractiveGalaxy(args): ReactElement {
    const [id, setId] = useState(args.planetId)
    return <GalaxyPage planetId={id} onChangePlanet={setId} />
  },
  decorators: [
    (Story): ReactElement => (
      <GalaxyStoryProviders>
        <PlayGameContextProvider {...context}>
          <div className="flex" style={{ width: 600, height: 600 }}>
            <Story />
          </div>
        </PlayGameContextProvider>
      </GalaxyStoryProviders>
    ),
  ],
} satisfies Meta<typeof GalaxyPage>

export default meta
type Story = StoryObj<typeof meta>

export const Interactive: Story = {}
