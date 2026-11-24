/** The MusicXML score cut to its first measures, in each part. */
export function firstMeasuresOf(musicXml: string, count: number): string {
  let position = 0;
  return musicXml.replaceAll(PART_OR_MEASURE, (element) => {
    if (element.startsWith("<part")) {
      position = 0;
      return element;
    }
    position += 1;
    return position <= count ? element : "";
  });
}

/** A part's opening tag, or a whole measure, which MusicXML never nests. */
const PART_OR_MEASURE = /<part\b[^>]*>|<measure\b[\s\S]*?<\/measure>/g;
