// Saves a file from the app. On iPhone the share sheet offers "Save to Files";
// elsewhere the browser downloads it.

export async function shareFile(name: string, text: string, type: string): Promise<void> {
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return;
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return; // the learner closed the sheet
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Lets the learner pick a file and returns its text (null if cancelled). */
export function pickTextFile(accept: string): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    // In the page while it is open: Safari may forget one that is not, and then nothing happens.
    input.hidden = true;
    document.body.append(input);
    const done = (text: string | null) => {
      input.remove();
      resolve(text);
    };
    input.oncancel = () => done(null);
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return done(null);
      f.text().then(done, () => done(null));
    };
    input.click();
  });
}
