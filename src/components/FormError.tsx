/** A form's error message, read out as soon as it appears. Renders nothing without a message. */
export default function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p className="form-error" role="alert">
      {message}
    </p>
  )
}
