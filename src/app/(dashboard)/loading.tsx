export default function Loading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Cargando">
      <div className="space-y-2">
        <div className="skeleton h-9 w-40" />
        <div className="skeleton h-4 w-52" />
      </div>
      <div className="space-y-5">
        <div className="skeleton h-5 w-56" />
        <div className="skeleton h-[180px] w-full rounded-2xl" />
      </div>
    </div>
  );
}
