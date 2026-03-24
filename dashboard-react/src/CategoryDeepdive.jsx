export default function StitchScreen({ src, title }) {
  return (
    <iframe
      src={src}
      title={title}
      style={{ width: '100%', height: 'calc(100vh - 56px)', border: 'none', display: 'block' }}
    />
  )
}
