import { useParams } from 'react-router-dom'
import { FormDataSuratTagihan } from './FormDataSuratTagihan'

export const FormDataSuratTagihanRoute = () => {
  const { idwp } = useParams<{ idwp: string }>()
  return <FormDataSuratTagihan key={idwp} />
}
