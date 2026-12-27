// Folix converts documents locally. Never acknowledge uploads as converted files.
export function POST() {
  return Response.json(
    { error: 'Server conversion is unavailable. Open /convert to process files in your browser.' },
    { status: 410 },
  );
}
