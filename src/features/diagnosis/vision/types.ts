/** Files the vision page asks the app for, since it cannot read the device storage. */
export type EngineFile = 'engine' | 'detect' | 'classify';

/** Box in pixels of the image sent to the page. */
export type PageBox = { x: number; y: number; width: number; height: number };

export type DetectOutput = {
  box: PageBox;
  confidence: number;
  label: string;
} | null;

export type ClassifyOutput = { label: string; confidence: number };

export type EngineJob = { id: number; kind: 'detect' | 'classify'; imageBase64: string };

export type EngineReply = {
  id: number;
  ms: number;
  detect?: DetectOutput;
  classify?: ClassifyOutput;
  error?: string;
};
