import { useState } from 'react';
import { Button, Modal, Input, message, Tooltip } from 'antd';
import { Copy } from 'lucide-react';
import { copyTextToClipboard } from '../../utils/clipboard';

export default function HostedCopyButton({ text, label = '复制 AppID', disabled = false }: { text: string; label?: string; disabled?: boolean }) {
  const [manual, setManual] = useState(false);
  const [copying, setCopying] = useState(false);
  const copy = async () => {
    if (copying) return;
    setCopying(true);
    try {
      const result: unknown = await copyTextToClipboard(text);
      if (result === false) throw new Error('Clipboard rejected');
      message.success('已复制');
    } catch {
      setManual(true);
    } finally { setCopying(false); }
  };
  return <>
    <Tooltip title={label}>
      <Button aria-label={label} icon={<Copy size={14} />} loading={copying} disabled={disabled} onClick={() => void copy()}>{label}</Button>
    </Tooltip>
    <Modal title="自动复制失败，请手动复制" open={manual} onCancel={() => setManual(false)} footer={<Button onClick={() => setManual(false)}>关闭</Button>}>
      <Input.TextArea value={text} readOnly autoSize={{ minRows: 3, maxRows: 14 }} onFocus={event => event.target.select()} aria-label="待复制内容" />
    </Modal>
  </>;
}
