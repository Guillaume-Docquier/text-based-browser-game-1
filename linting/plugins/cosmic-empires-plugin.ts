import { allowedComments } from "./allowed-comments.ts"
import { moduleRootFiles } from "./module-root-files.ts"
import { noRenamedImports } from "./no-renamed-imports.ts"

export default {
  meta: {
    name: "cosmic-empires",
  },
  rules: {
    "allowed-comments": allowedComments,
    "module-root-files": moduleRootFiles,
    "no-renamed-imports": noRenamedImports,
  },
}
