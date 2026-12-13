import { useStore } from '../lib/store'
import { useFeedback } from './feedback'

/** Exclui uma transação na hora e oferece "Desfazer" no aviso (sem caixa de confirmação no meio do caminho) */
export function useDeleteTx() {
  const { deleteTx, restoreTx } = useStore()
  const { toast } = useFeedback()
  return (id: string) => {
    const removed = deleteTx(id)
    if (!removed) return
    const name = removed.description.trim() || 'Transação'
    toast(`“${name}” foi excluída.`, { undo: () => restoreTx(removed) })
  }
}
