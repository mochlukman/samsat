type PlaceholderPageProps = {
  title: string
}

export const PlaceholderPage = ({ title }: PlaceholderPageProps) => {
  return (
    <section>
      <h1>{title}</h1>
      <p>This page is a placeholder for the sidebar menu route.</p>
    </section>
  )
}
