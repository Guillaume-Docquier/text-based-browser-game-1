# `endingAfterTurn` requirements

Next ID number: 0003

## Prefixes

| ID  | Stands for           |
| --- | -------------------- |
| END | Shared match ending. |

## Requirements

| ID       | Requirement                                                                                                                                                                                                 |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| END-0001 | When final progress for the turn reaches or exceeds the fixed swarm target, record shared success on that turn, including when the completing turn is 100. Preserve the full progress, including overshoot. |
| END-0002 | When turn 100 resolves below the target, record a shared loss for every player. Turn 100 remains playable through its normal resolution; turn 101 never opens.                                              |
