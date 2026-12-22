export function openModal(dialog: HTMLDialogElement | undefined) {
  if (!dialog || dialog.open) return
  dialog.showModal()
}

export function closeOnBackdrop(event: MouseEvent, dialog: HTMLDialogElement) {
  if ('closedBy' in HTMLDialogElement.prototype || event.target !== dialog) return
  const rect = dialog.getBoundingClientRect()
  const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom
  if (!inside) dialog.close()
}
