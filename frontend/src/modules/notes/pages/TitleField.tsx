const TEXT =
  'col-start-1 row-start-1 w-full whitespace-pre-wrap break-words text-3xl font-semibold tracking-tight';

/**
 * The note's title: one line of text that wraps instead of scrolling. A hidden
 * copy in the same grid cell gives the textarea its height.
 */
export function TitleField({
  value,
  onChange,
  onEnter,
  onBlur,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  onEnter?: () => void;
  onBlur?: () => void;
  autoFocus?: boolean;
}) {
  return (
    <div className="grid">
      <div aria-hidden className={`${TEXT} invisible`}>
        {value || ' '}
        {'​'}
      </div>
      <textarea
        aria-label="Title"
        placeholder="Title"
        maxLength={200}
        rows={1}
        autoFocus={autoFocus}
        className={`${TEXT} resize-none overflow-hidden border-0 bg-transparent p-0 placeholder:text-muted-foreground focus-visible:outline-none`}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[\r\n]+/g, ' '))}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          onEnter?.();
        }}
        onBlur={onBlur}
      />
    </div>
  );
}
