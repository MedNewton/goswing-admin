export default async function Page({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  void doc;
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-8">
      <h1 className="m-0 text-4xl font-extrabold tracking-[-0.03em]">Legal</h1>
    </div>
  );
}
