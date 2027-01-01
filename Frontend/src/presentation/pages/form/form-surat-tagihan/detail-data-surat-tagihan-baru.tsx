import { useParams } from 'react-router-dom'
import { SuratTagihanDetailView } from './SuratTagihanDetailView'

export const DetailDataSuratTagihanBaru = () => {
  const { idwp } = useParams<{ idwp: string }>()
  return <SuratTagihanDetailView key={idwp} id={idwp} />
}
