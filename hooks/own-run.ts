import type { CanonicalFill } from '../types'
import type { SlashCommand } from './cards'
import { NOTES_RUN_ID, runName } from './notes'

export const FILLS_KEPT = 20

export type OwnCommand = 'prismantis' | typeof NOTES_RUN_ID

export const ownCommands = (releaseNotes: boolean): readonly OwnCommand[] => (releaseNotes ? ['prismantis', NOTES_RUN_ID] : ['prismantis'])

export const isOwnCommand = (command: string, releaseNotes: boolean): boolean => ownCommands(releaseNotes).some(own => own === runName(command))

export const pendingFill = ({ command, args }: SlashCommand): CanonicalFill => ({ command: runName(command), args: args.trim() }) as CanonicalFill

export const filledMark = (fills: Readonly<Record<string, CanonicalFill>>, command: string, args: string): string | undefined => {
  const typed = pendingFill({ command, args })
  return Object.entries(fills).findLast(([, fill]) => fill.command === typed.command && fill.args === typed.args)?.[0]
}

export const DRAFT_IN_BOX = 'The prompt box is not empty: send or clear it, then press the run button of the card again'
