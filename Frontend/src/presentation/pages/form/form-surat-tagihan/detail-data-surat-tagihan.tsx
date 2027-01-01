import { useParams } from 'react-router-dom'
import { SuratTagihanDetailView } from './SuratTagihanDetailView'

export const DetailDataSuratTagihan = () => {
  const { idpenagihan } = useParams<{ idpenagihan: string }>()
  return <SuratTagihanDetailView key={idpenagihan} id={idpenagihan} existing />
}
