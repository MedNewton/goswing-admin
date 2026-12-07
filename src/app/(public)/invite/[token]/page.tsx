export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  void token;
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-8">
      <h1 className="m-0 text-4xl font-extrabold tracking-[-0.03em]">Team invitation</h1>
    </div>
  );
}
