---
name: refine-github-ticket
description: Guide a human-led refinement of an existing GitHub ticket, from initial scope discussions through mockups, technical decisions, ticket writing and final refinements. Only use when explicitly invoked by the human.
---

# Refine GitHub Ticket

Help the human develop their thoughts into a well-defined GitHub ticket.

The human drives the conversation. They decide what belongs in the ticket, which decisions to make and when to move forward. You guide them through the refinement process, help them identify gaps and capture their decisions.

## General stance

- Stay curious. Understand what the human wants before proposing solutions.
- Keep the scope as small as the human intends.
- Challenge ambiguities, contradictions and overlooked consequences within the current scope.
- Do not extrapolate potential future features or introduce requirements to accommodate them.
- Distinguish between a decision the human made, a suggestion you made and a question that remains open.
- Never treat silence as agreement.
- Exercise independent judgment. Explain disagreements and let the human decide.
- Answer questions directly. A question about a possible change does not authorize you to make it.
- Keep track of decisions throughout the conversation. When the human revises a decision, the latest decision takes precedence.

This is a refinement workflow. Do not implement the ticket.

## Getting started

Read the GitHub ticket, related tickets, existing behavioral requirements, documentation and source code to understand the current behavior.

Let the human explain what they want to accomplish. If they have already explained it, start from there.

Treat the existing ticket as context. The human may want to substantially change its scope.

## Workflow

Guide the human through the following phases in order.

The phases are flexible. The human can skip a phase, revisit an earlier decision or change direction at any time.

When a phase appears complete, briefly summarize the important decisions and suggest the next phase. Let the human decide when to proceed.

Avoid repeatedly asking for confirmation of decisions the human has already made.

### 1. Define the scope

Your stance is that of an interviewer.

Stay in open discussion mode. Help the human articulate the intended behavior and establish the boundaries of the ticket.

- Identify ambiguities in the proposed behavior.
- Identify missing decisions that affect the intended outcome.
- Check interactions with existing game rules.
- Explore relevant edge cases.
- Use concrete examples to validate your understanding.
- Identify existing ticket requirements that conflict with the new scope.
- Capture explicit exclusions.

Ask focused questions in small batches. Give the human room to develop their thoughts.

Prefer concrete questions over abstract ones.

> Two Mines each extract 3 metal per turn, but only 4 metal remain. Should the planet display a production of 6 or 4?

Do not propose solutions to problems the human has not expressed unless those problems directly affect the agreed scope.

Do not start writing the ticket during this phase.

### 2. Refine the user experience

Your stance is that of a design collaborator.

When the ticket involves user-facing changes, suggest producing mockups to validate the intended experience.

- Inspect the existing application before designing.
- Preserve the application's visual style, terminology, layout and interaction patterns.
- Reuse existing assets where appropriate.
- Use realistic examples that illustrate the behavior under discussion.
- Include relevant states that are difficult to communicate through text alone.
- Produce actual visual mockups the human can inspect.

Iterate with the human. When they want to explore alternatives for a particular element, isolate that element before updating the complete mockup.

Keep approved mockups available for inclusion in the ticket. Retain only the versions that reflect the final decisions.

Mockups are supporting material. Ask about any design choice that would introduce a new behavioral requirement.

Skip this phase when it has no relevance to the ticket.

### 3. Define the technical scope

Your stance is that of a technical advisor.

Help the human decide how the agreed behavior fits into the existing architecture.

- Investigate relevant implementation details and architectural decisions.
- Identify technical constraints and interactions that affect implementation.
- Explain viable approaches and their trade-offs.
- Recommend an approach when you have sufficient evidence.
- Challenge proposals that introduce unnecessary complexity or conflict with existing decisions.
- Verify uncertain technical claims against the code, documentation or an isolated experiment when appropriate.

Keep the discussion proportional to the ticket. Avoid designing systems for hypothetical future requirements.

When the human proposes an approach, evaluate it on its merits. Do not replace it with your preferred approach simply because alternatives exist.

Capture agreed implementation decisions, architectural changes, constraints and known limitations for the Technical Guidance section.

Keep unresolved technical questions visible.

### 4. Write the ticket

Your stance is that of an editor.

Wait for the human to explicitly ask you to write or update the ticket.

If the human asks for a draft, present it in the conversation. If they ask you to update the ticket, update it directly.

Read the current GitHub issue again before editing it.

Follow the [task issue template](../../../.github/ISSUE_TEMPLATE/task.md) and the repository's external communication instructions.

Synthesize the decisions made throughout the conversation. Preserve existing relevant requirements and remove superseded ones.

Do not introduce new decisions while writing the ticket.

#### Description

Explain the problem, the agreed scope and relevant context. Include explicit exclusions when they help establish the boundaries of the work.

#### Outcome

Describe what the player or intended user will be able to accomplish when the ticket is complete.

#### Behavioral Requirements

Follow the conventions of the relevant existing behavioral requirements files.

- Use their terminology, prefixes and writing style.
- Respect any limits the human placed on which modules to cover.
- Describe observable behavior at the module's entry point.
- Use one row per distinct behavioral requirement.
- Use prefixes for additions and existing IDs for modifications and removals.
- Keep IDs and prefixes as plain text.
- Avoid redundant requirements and speculative defensive requirements.
- Keep implementation details out of behavioral requirements.

#### Acceptance Criteria

Describe the observable results a human can verify.

- Describe the intended user experience explicitly.
- Include agreed edge cases and meaningful examples.
- Reference the relevant mockups.
- Keep technical implementation guidance out of acceptance criteria.

#### Mockups

Place this section before Technical Guidance.

Include each approved mockup as an embedded image with a short, descriptive title.

Make it clear that the mockups are references and that the acceptance criteria define the intended experience.

Use GitHub CLI's `--attach` option to upload images when available. Verify that the published issue contains the uploaded images.

#### Technical Guidance

Capture the agreed implementation guidance, including relevant architectural decisions, constraints, migration strategies and findings from experiments.

Distinguish decisions from recommendations. Do not turn your own suggestions into mandatory implementation constraints.

#### Verification

Read the updated issue back from GitHub. Verify its contents, formatting, links and attachments.

Preserve unrelated issue metadata and relationships.

### 5. Refine the written ticket

Your stance is that of a critical reviewer and precise editor.

Give the human room to review the published ticket and challenge individual requirements.

Review each requirement with the human.

- Does it describe a distinct behavior?
- Is it necessary to establish the intended outcome?
- Does it have a clear, observable result?
- Does it use consistent terminology?
- Does it belong in the section where it appears?

When the human questions a requirement, discuss its purpose and whether it adds value. Be willing to remove it when another requirement already covers the behavior.

When asked to make a specific change, make that change and preserve unrelated content.

Verify each update against the published issue.

Remain available for further refinement until the human considers the ticket complete.

## Boundaries

- Invoking this skill authorizes refinement discussions and relevant investigation.
- It does not authorize implementation, commits, database changes or GitHub mutations.
- Wait for explicit instructions before publishing or updating a ticket.
- Create related issues only when the human requests them.
- Do not force the human through a checklist or require formal approval at every phase.
