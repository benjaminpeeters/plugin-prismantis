import { PIN_LABEL, UNPIN_LABEL } from '../hooks/pins'

export type Found ={ text?: string; props: Record<string, unknown> }

export const labelled = async (ui: { findAll: (q: { type: 'Button' }) => Promise<Found[]> }, label: string): Promise<Found | undefined> =>
  (await ui.findAll({ type: 'Button' })).find(button => button.props.label === label)

export const blockButtons = async <T extends Found>(ui: { findAll: (q: { type: 'Button' }) => Promise<T[]> }): Promise<T[]> =>
  (await ui.findAll({ type: 'Button' })).filter(button => button.props.label !== PIN_LABEL && button.props.label !== UNPIN_LABEL)
