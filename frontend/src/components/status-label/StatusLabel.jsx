import { STATUSES } from './statuses'

export default function StatusLabel({ status }) {
  const { name, Icon, look } = STATUSES[status]

  return (
    <span
      className={`inline-flex flex-none items-center gap-1.5 rounded-full py-0.5 pr-2.5 pl-1.5 text-[0.8125rem] font-semibold ${look}`}
    >
      <Icon size={15} />
      {name}
    </span>
  )
}
