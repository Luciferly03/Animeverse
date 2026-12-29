---
name: react-bits
description: Use React Bits animated React components and backgrounds when the user explicitly requests motion-rich React UI, interactive visual effects, animated typography, component galleries, or distinctive React interface details. First check that the target project uses React and identify its styling setup.
---

# React Bits

React Bits is a component library, not an upstream Codex Agent Skill. This project-level guide records how to use the official library safely.

## Before using it

1. Inspect the target project's framework, package manager, React version, and styling setup.
2. Do not add React, Tailwind, shadcn, or a new build system to a non-React project just to use React Bits.
3. Match the component flavor to the project: JavaScript or TypeScript, with CSS or Tailwind.
4. Prefer a small number of components that support the product's visual direction. Avoid adding motion for decoration alone, and respect reduced-motion preferences.

## Official installation methods

Use the shadcn registry when the project already supports shadcn:

```bash
npx shadcn@latest add @react-bits/SplitText-TS-TW
```

Or use jsrepo:

```bash
npx jsrepo@latest add https://reactbits.dev/r/SplitText-TS-TW
```

Replace `SplitText-TS-TW` with the exact component and flavor selected from the official catalogue. Do not guess component names.

For shadcn MCP discovery, add the registry to an existing `components.json` only after checking its current contents:

```json
{
  "registries": {
    "@react-bits": "https://reactbits.dev/r/{name}.json"
  }
}
```

Follow the official MCP guide at https://reactbits.dev/get-started/mcp for client-specific connection steps.

## Project fit

ANIMEVERSE currently uses a vanilla HTML/CSS/JavaScript application structure rather than a React app. Therefore, do not install React Bits components or migrate the app framework as part of this skill installation. Use this guide only if a future, explicitly approved React surface is introduced. For the current app, prefer implementing equivalent lightweight effects in the existing stack.
