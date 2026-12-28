import { composeStories } from "@storybook/react-vite"
import { describe, expect, it } from "vitest"
import { page, userEvent } from "vitest/browser"
import * as stories from "./PlanetsPage.stories.tsx"

const { Interactive } = composeStories(stories)
const aster = "55:16:05"
const eos = "51:34:10"
const iona = "42:19:15"
const juno = "46:11:05"
const neris = "45:86:15"
const terra = "45:68:10"
const small = "54:23:20"
const medium = "63:94:10"
const large = "72:08:05"
const unknown = [small, medium, large]

async function renderPlanets(): Promise<void> {
  await page.viewport(1100, 720)
  await Interactive.run()
  await page.getByRole("textbox", { name: "Search planets" }).click()
}

async function showUnknown(): Promise<void> {
  await page.getByRole("button", { name: "Visibility" }).click()
  await page.getByRole("checkbox", { name: "Unknown" }).click()
  await userEvent.keyboard("{Escape}")
}

async function expectPlanets(coordinates: readonly string[]): Promise<void> {
  const links = page.getByRole("table", { name: "Planets" }).getByRole("link")
  await expect.poll(() => links.all().map((link) => link.element().textContent)).toEqual(coordinates)
}

async function expectCells(coordinates: string, cells: readonly string[]): Promise<void> {
  const row = page.getByRole("row").filter({ has: page.getByRole("link", { name: coordinates }) })
  await expect
    .poll(() =>
      row
        .getByRole("cell")
        .all()
        .map((cell) => cell.element().textContent),
    )
    .toEqual(cells)
}

describe("PlanetsPage", () => {
  it("should start with all owners and only observed planets, in ascending owner order", async () => {
    await renderPlanets()
    await page.mark("Check the default filters and observed planets", async () => {
      await expect.element(page.getByRole("columnheader", { name: "Owner" })).toHaveAttribute("aria-sort", "ascending")
      await expect.element(page.getByRole("button", { name: "Owner", exact: true }).first()).toHaveTextContent("All")
      await expect.element(page.getByRole("button", { name: "Visibility" })).toHaveTextContent("2 selected")
      await expect.element(page.getByText("6 of 9 planets")).toBeVisible()
      await expectPlanets([terra, juno, iona, neris, eos, aster])
    })
    await page.mark("Read current values, this turn's survey and older observations", async () => {
      const headers = page.getByRole("columnheader")
      await expect
        .poll(() => headers.all().map((header) => header.element().textContent))
        .toEqual([
          "Planet",
          "Owner",
          "Coordinates",
          "Observation age",
          "Area",
          "Metal density",
          "Remaining deposit",
          "Metal production",
          "Income",
        ])
      await expectCells(eos, ["Eos", "Orion", eos, "", "12", "3", "55 metal", "", ""])
      await expectCells(aster, ["Aster", "Unclaimed", aster, "0 turns", "3", "3", "49 metal", "", ""])
      await expectCells(iona, ["Iona", "Orion", iona, "1 turn", "6", "4", "0 metal", "0 metal", ""])
      await expectCells(neris, ["Neris", "Orion", neris, "8 turns", "10", "2", "11 metal", "+4 metal", "+5 credits"])
      await expectCells(terra, ["Terra", "Mira", terra, "", "14", "4", "2 metal", "+2 metal", "+10 credits"])
    })
  })

  it("should combine owner and visibility selections without closing either menu on changes", async () => {
    await renderPlanets()
    const owner = page.getByRole("button", { name: "Owner", exact: true }).first()
    const visibility = page.getByRole("button", { name: "Visibility" })
    const empty = page.getByText("No matching planets")
    await page.mark("Exclude unknown owners, then enable all visibility states", async () => {
      await owner.click()
      await page.getByRole("checkbox", { name: "Unknown" }).click()
      await expect.element(owner).toHaveTextContent("3 selected")
      await userEvent.keyboard("{Escape}")
      await showUnknown()
      await expect.element(visibility).toHaveTextContent("All")
      await expectPlanets([terra, juno, iona, neris, eos, aster])
    })
    await page.mark("Select only players, then one, then none and finally unknown owners", async () => {
      await owner.click()
      await page.getByRole("checkbox", { name: "Unclaimed" }).click()
      await expectPlanets([terra, juno, iona, neris, eos])
      await page.getByRole("checkbox", { name: "Mira" }).click()
      await expect.element(owner).toHaveTextContent("Orion")
      await expectPlanets([iona, neris, eos])
      await page.getByRole("checkbox", { name: "Orion" }).click()
      await expect.element(owner).toHaveTextContent("None")
      await expect.element(empty).toBeVisible()
      await page.getByRole("checkbox", { name: "Unknown" }).click()
      await expectPlanets(unknown)
      await page.getByRole("checkbox", { name: "Unclaimed" }).click()
      await expectPlanets([aster, ...unknown])
      await userEvent.keyboard("{Escape}")
    })
    await page.mark("Hide unknown planets and clear visibility without changing owners", async () => {
      await visibility.click()
      await page.getByRole("checkbox", { name: "Unknown" }).click()
      await page.getByRole("checkbox", { name: "Visible", exact: true }).click()
      await expect.element(visibility).toHaveTextContent("Previously seen")
      await expectPlanets([aster])
      await page.getByRole("checkbox", { name: "Previously seen" }).click()
      await expect.element(visibility).toHaveTextContent("None")
      await expect.element(empty).toBeVisible()
      await expect.element(owner).toHaveTextContent("2 selected")
    })
  })

  it("should find observed names and public coordinates without treating unknown placeholders as names", async () => {
    await renderPlanets()
    await showUnknown()
    const search = page.getByRole("textbox", { name: "Search planets" })
    await page.mark("Read unknown planets by coordinates and public area range", async () => {
      await expectCells(small, ["Unknown", "Unknown", small, "—", "2–6", "Unknown", "Unknown", "", ""])
      await expectCells(medium, ["Unknown", "Unknown", medium, "—", "9–12", "Unknown", "Unknown", "", ""])
      await expectCells(large, ["Unknown", "Unknown", large, "—", "13–19", "Unknown", "Unknown", "", ""])
    })
    await page.mark("Find a previously seen planet, then an unknown planet", async () => {
      await expect.element(page.getByText("9 planets", { exact: true })).toBeVisible()
      await search.fill(" nEr ")
      await expect.element(page.getByText("1 of 9 planets")).toBeVisible()
      await expectPlanets([neris])
      await search.fill("Unknown")
      await expect.element(page.getByText("No matching planets")).toBeVisible()
      await search.fill("63:94")
      await expectPlanets([medium])
      await expect
        .element(page.getByRole("link", { name: medium }))
        .toHaveAttribute("href", "/games/1/play/galaxy?planetId=00000000-0000-4000-8000-000000000063")
    })
  })

  it("should sort by every column while keeping unknown values last and breaking ties by ascending coordinates", async () => {
    await renderPlanets()
    await showUnknown()
    const orders = [
      {
        column: "Planet",
        ascending: [aster, eos, iona, juno, neris, terra, ...unknown],
        descending: [terra, neris, juno, iona, eos, aster, ...unknown],
      },
      {
        column: "Coordinates",
        ascending: [iona, terra, neris, juno, eos, small, aster, medium, large],
        descending: [large, medium, aster, small, eos, juno, neris, terra, iona],
      },
      {
        column: "Observation age",
        ascending: [terra, juno, eos, aster, iona, neris, ...unknown],
        descending: [neris, iona, terra, juno, eos, aster, ...unknown],
      },
      {
        column: "Metal density",
        ascending: [neris, juno, eos, aster, iona, terra, ...unknown],
        descending: [iona, terra, eos, aster, neris, juno, ...unknown],
      },
      {
        column: "Remaining deposit",
        ascending: [iona, terra, neris, juno, aster, eos, ...unknown],
        descending: [eos, aster, juno, neris, terra, iona, ...unknown],
      },
      {
        column: "Metal production",
        ascending: [iona, terra, neris, juno, eos, aster, ...unknown],
        descending: [neris, terra, iona, juno, eos, aster, ...unknown],
      },
      {
        column: "Income",
        ascending: [neris, terra, iona, juno, eos, aster, ...unknown],
        descending: [terra, neris, iona, juno, eos, aster, ...unknown],
      },
      {
        column: "Area",
        ascending: [aster, small, iona, juno, neris, medium, eos, terra, large],
        descending: [large, terra, eos, medium, neris, juno, iona, small, aster],
      },
      {
        column: "Owner",
        ascending: [terra, juno, iona, neris, eos, aster, ...unknown],
        descending: [iona, neris, eos, terra, juno, aster, ...unknown],
      },
    ]
    for (const { column, ascending, descending } of orders) {
      await page.mark(`Sort by ${column} and reverse the order`, async () => {
        const header = page.getByRole("columnheader", { name: column, exact: true })
        const sort = header.getByRole("button", { name: column, exact: true })
        await sort.click()
        await expect.element(header).toHaveAttribute("aria-sort", "ascending")
        await expectPlanets(ascending)
        await sort.click()
        await expect.element(header).toHaveAttribute("aria-sort", "descending")
        await expectPlanets(descending)
      })
    }
  })
})
