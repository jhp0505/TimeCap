const React=window.React; const { useEffect, useRef, useState }=React;
import { icons } from './icons.js';
import { clock, range } from './model.js';
const _jsx=(tag,props,key)=>React.createElement(tag,key===undefined?props:{...props,key}), _jsxs=_jsx, _Fragment=React.Fragment;
export function Icon({
  name,
  size = 19
}) {
  return _jsx("svg", {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.9",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
    children: icons[name].map(([tag, attrs], i) => React.createElement(tag, {
      ...attrs,
      key: i
    }))
  });
}
export function go(hash) {
  location.hash = hash;
}
export function Heading({
  title,
  sub,
  children
}) {
  return _jsxs("div", {
    className: "heading",
    children: [_jsxs("div", {
      children: [_jsx("h1", {
        children: title
      }), _jsx("p", {
        children: sub
      })]
    }), children]
  });
}
export function Modal({
  title,
  close,
  children
}) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return _jsx("dialog", {
    ref: ref,
    onCancel: close,
    onClick: e => {
      if (e.target === ref.current) close();
    },
    children: _jsxs("div", {
      className: "modal-body",
      children: [_jsxs("div", {
        className: "row between",
        children: [_jsx("h2", {
          children: title
        }), _jsx("button", {
          className: "icon",
          "aria-label": "\uB2EB\uAE30",
          onClick: close,
          children: _jsx(Icon, {
            name: "X"
          })
        })]
      }), children]
    })
  });
}
export function TimeSelect({
  value,
  start = 0,
  end = 96,
  step = 2,
  onChange,
  label
}) {
  return _jsxs("div", {
    className: "select-wrap",
    children: [_jsx(Icon, {
      name: "Clock3",
      size: 17
    }), _jsx("select", {
      "aria-label": label,
      value: value,
      onChange: e => onChange(Number(e.target.value)),
      children: range(Math.floor((end - start) / step) + 1).map(i => start + step * i).map(n => _jsx("option", {
        value: n,
        children: clock(n)
      }, n))
    }), _jsx(Icon, {
      name: "ChevronDown",
      size: 16
    })]
  });
}
export function Copy({
  text,
  label = '복사',
  className = 'secondary'
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(false), 2300);
    return () => clearTimeout(timeout);
  }, [copied]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      window.prompt('아래 내용을 길게 눌러 복사해 주세요.', text);
    }
  }
  return _jsxs("button", {
    className: className,
    onClick: copy,
    children: [_jsx(Icon, {
      name: copied ? 'Check' : 'Copy',
      size: 17
    }), copied ? '복사 완료' : label]
  });
}
export function Share({
  url,
  reply = false
}) {
  const title = reply ? 'TimeCap 모임 응답' : 'TimeCap 모임 초대';
  return _jsxs("div", {
    className: "share",
    children: [_jsx("p", {
      children: reply ? '이 링크를 주최자에게 보내면 주최자가 결과에 추가할 수 있어요.' : '카카오톡에 초대 링크를 보내세요. 친구들이 보낸 응답 링크를 이 브라우저에서 열면 결과에 합쳐져요.'
    }), _jsxs("div", {
      className: "row",
      children: [_jsx("input", {
        readOnly: true,
        "aria-label": title + ' 링크',
        value: url,
        onFocus: e => e.target.select()
      }), _jsx(Copy, {
        text: url,
        className: "primary",
        label: reply ? '응답 링크 복사' : '초대 링크 복사'
      })]
    }), typeof navigator.share === 'function' && _jsxs("button", {
      className: "secondary full",
      onClick: () => navigator.share({
        url,
        title
      }).catch(() => {}),
      children: [_jsx(Icon, {
        name: "Share2"
      }), "\uB2E4\uB978 \uC571\uC73C\uB85C \uACF5\uC720"]
    })]
  });
}
