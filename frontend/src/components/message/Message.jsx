/** What a page shows when it has no content. `children` can be a button or a link. */
export default function Message({ title, text, children }) {
  return (
    <div className="mx-auto max-w-90 pt-20 text-center">
      <p className="text-lg font-semibold">{title}</p>
      <p className="mb-6 text-balance text-muted">{text}</p>
      {children && <div className="mb-6">{children}</div>}
      <div className="h-2.5 rounded-b-[3px] bg-wood" />
    </div>
  )
}
