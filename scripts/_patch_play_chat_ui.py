from pathlib import Path
p = Path(r"e:\放置框架\Interactive-fiction-frontend\Romance\src\components\ModWorkshop.tsx")
text = p.read_text(encoding="utf-8")
start = text.index("  /* 平台")
# find comment more safely
idx = text.find("embedInShell) {")
# find the platform comment before embed block used in shell
marker = 'if (embedInShell) {'
# find the SECOND occurrence? Actually first platform shell uses if (embedInShell)
# Find unique comment
for m in ["  /* 平台", "  /* \u5e73\u53f0"]:
    pass
# Locate by unique ViewSwitch line still present
old_start_token = '<ViewSwitch value={genView}'
i = text.index(old_start_token)
# walk back to comment
start = text.rfind('  /*', 0, i)
end = text.index('  return (\n    <Wrap modal={!!target} onClose={back}>')
print('start_line_guess', text[start:start+40].replace('\n',' '))
print('found', start, end)
