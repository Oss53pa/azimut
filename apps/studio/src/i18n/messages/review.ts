/**
 * J4 et R7.4 — l'annotation en révision, dans le panneau de détail du
 * tableau des messages.
 *
 * Fragment à part : `message-table.ts` approche des 400 lignes que A2.4 fixe.
 */
export const REVIEW_FR = {
  'conception.review.list.label': 'Annotations de la ligne',
  'conception.review.state.open': 'Ouverte',
  'conception.review.state.resolved': 'Traitée',
  'conception.review.state.rejected': 'Refusée',
  'conception.review.new.body': 'Nouvelle remarque',
  'conception.review.new.ink': 'Tracé au stylet (facultatif)',
  'conception.review.new.ink_clear': 'Effacer le tracé',
  'conception.review.new.submit': 'Annoter',
  'conception.review.new.submit_selection': 'Annoter les {count} lignes sélectionnées',
  'conception.review.new.empty': 'Écrivez une remarque ou tracez-la : une annotation vide n’est pas enregistrée.',
  'conception.review.ink.touch_refused': 'Le tracé au doigt n’est pas proposé : écrivez au stylet ou à la souris, ou au clavier.',
  'conception.review.ink.note': 'Note manuscrite',
  'conception.review.reply.label': 'Répondre',
  'conception.review.reply.submit': 'Envoyer la réponse',
  'conception.review.action.resolve': 'Traiter',
  'conception.review.action.reject': 'Refuser',
  'conception.review.action.reopen': 'Rouvrir',
  'conception.review.read_only': 'Votre rôle consulte les annotations sans en poser.',
  'conception.review.blocking': '{count} annotation(s) ouverte(s) sur ce tableau : l’approbation reste bloquée tant qu’elles ne sont ni traitées ni refusées.',
  'conception.review.offline': 'Hors ligne : l’annotation est gardée sur ce poste et partira au retour du réseau.',
};

export const REVIEW_EN: Readonly<Record<keyof typeof REVIEW_FR, string>> = {
  'conception.review.list.label': 'Line annotations',
  'conception.review.state.open': 'Open',
  'conception.review.state.resolved': 'Resolved',
  'conception.review.state.rejected': 'Rejected',
  'conception.review.new.body': 'New remark',
  'conception.review.new.ink': 'Stylus note (optional)',
  'conception.review.new.ink_clear': 'Clear the note',
  'conception.review.new.submit': 'Annotate',
  'conception.review.new.submit_selection': 'Annotate the {count} selected lines',
  'conception.review.new.empty': 'Write or draw a remark: an empty annotation is not saved.',
  'conception.review.ink.touch_refused': 'Drawing with a finger is not offered: write with a stylus or a mouse, or type.',
  'conception.review.ink.note': 'Handwritten note',
  'conception.review.reply.label': 'Reply',
  'conception.review.reply.submit': 'Send the reply',
  'conception.review.action.resolve': 'Resolve',
  'conception.review.action.reject': 'Reject',
  'conception.review.action.reopen': 'Reopen',
  'conception.review.read_only': 'Your role reads annotations without adding any.',
  'conception.review.blocking': '{count} open annotation(s) on this schedule: approval stays blocked until they are resolved or rejected.',
  'conception.review.offline': 'Offline: the annotation is kept on this device and will be sent when the network is back.',
};
