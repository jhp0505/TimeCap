const React=window.React; const { useRef, useState }=React;
import { fromSnutt, lengthText, perDay, range, sampleWeek, weekdays, clock } from './model.js';
import { Icon, Modal } from './ui.js';
const _jsx=(tag,props,key)=>React.createElement(tag,key===undefined?props:{...props,key}), _jsxs=_jsx, _Fragment=React.Fragment;
export function ImportWeek({
  apply,
  close
}) {
  const [image, setImage] = useState('');
  const [first, setFirst] = useState(9);
  const [last, setLast] = useState(19);
  const [days, setDays] = useState(5);
  const [bounds, setBounds] = useState([.08, .08, .99, .99]);
  const [week, setWeek] = useState('');
  const [error, setError] = useState('');
  const preview = useRef(null);
  const dragging = useRef(-1);
  async function read(file) {
    if (!file) return;
    setError('');
    setImage('');
    setWeek('');
    try {
      if (file.size > 12 * 1024 * 1024) throw new Error('12MB 이내의 파일을 선택해 주세요.');
      if (file.name.toLowerCase().endsWith('.json')) {
        setWeek(fromSnutt(JSON.parse(await file.text())));
      } else {
        if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('PNG, JPG, WebP 또는 JSON 파일을 선택해 주세요.');
        const reader = new FileReader();
        reader.onload = () => setImage(String(reader.result));
        reader.onerror = () => setError('파일을 읽을 수 없어요.');
        reader.readAsDataURL(file);
      }
    } catch (e) {
      setError(e instanceof SyntaxError ? 'JSON 내용을 확인해 주세요.' : e.message);
    }
  }
  function detect() {
    const img = preview.current;
    const [x, y, right, bottom] = bounds;
    const canvas = document.createElement('canvas');
    canvas.width = days * 40;
    canvas.height = (last - first) * 64;
    const ctx = canvas.getContext('2d');
    try {
      ctx.drawImage(img, x * img.naturalWidth, y * img.naturalHeight, (right - x) * img.naturalWidth, (bottom - y) * img.naturalHeight, 0, 0, canvas.width, canvas.height);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      setWeek(sampleWeek(pixels.data, canvas.width, days, first, last));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }
  return _jsxs(Modal, {
    title: "SNUTT \uC2DC\uAC04\uD45C \uAC00\uC838\uC624\uAE30",
    close: close,
    children: [_jsx("p", {
      children: "\uC0C9\uC774 \uC788\uB294 \uC218\uC5C5 \uCE78\uC744 \uCC3E\uC544 \uACE0\uC815 \uC77C\uC815\uC73C\uB85C \uBC14\uAFD4\uC694. \uC774\uBBF8\uC9C0\uC640 \uD30C\uC77C\uC740 \uAE30\uAE30 \uC548\uC5D0\uC11C\uB9CC \uCC98\uB9AC\uD569\uB2C8\uB2E4."
    }), _jsxs("label", {
      className: "upload",
      children: [_jsx(Icon, {
        name: "FileUp",
        size: 20
      }), "\uCEA1\uCC98 \uC774\uBBF8\uC9C0 \uB610\uB294 SNUTT JSON \uC120\uD0DD", _jsx("input", {
        type: "file",
        accept: "image/png,image/jpeg,image/webp,.json",
        onChange: e => {
          var _e$target$files;
          read((_e$target$files = e.target.files) === null || _e$target$files === void 0 ? void 0 : _e$target$files[0]);
          e.target.value = '';
        }
      })]
    }), image && !week && _jsxs(_Fragment, {
      children: [_jsxs("p", {
        children: ["\uC2DC\uAC04\uACFC \uC694\uC77C \uAE00\uC790\uB97C \uBE7C\uACE0 ", _jsx("b", {
          children: "\uC218\uC5C5 \uACA9\uC790 \uC804\uCCB4"
        }), "\uC5D0 \uD30C\uB780 \uC810 \uB450 \uAC1C\uB97C \uB9DE\uCDB0 \uC8FC\uC138\uC694. \uCCAB \uC5F4\uC740 \uC6D4\uC694\uC77C\uC785\uB2C8\uB2E4."]
      }), _jsx("div", {
        className: "crop",
        children: _jsxs("div", {
          className: "crop-image",
          onPointerMove: e => {
            const k = dragging.current;
            if (k < 0) return;
            const rect = preview.current.getBoundingClientRect();
            const x = (e.clientX - rect.left) / rect.width,
              y = (e.clientY - rect.top) / rect.height;
            const [l, t, r, b] = bounds;
            setBounds(k === 0 ? [Math.max(0, Math.min(r - .1, x)), Math.max(0, Math.min(b - .1, y)), r, b] : [l, t, Math.min(1, Math.max(l + .1, x)), Math.min(1, Math.max(t + .1, y))]);
          },
          onLostPointerCapture: () => dragging.current = -1,
          children: [_jsx("img", {
            src: image,
            ref: preview,
            draggable: false,
            alt: "\uB0B4 \uC2DC\uAC04\uD45C",
            onError: () => {
              setError('이미지를 열 수 없어요.');
              setImage('');
            }
          }), _jsx("div", {
            className: "bounds",
            style: {
              left: bounds[0] * 100 + '%',
              top: bounds[1] * 100 + '%',
              width: (bounds[2] - bounds[0]) * 100 + '%',
              height: (bounds[3] - bounds[1]) * 100 + '%',
              backgroundSize: 100 / days + '% ' + 100 / (last - first) + '%'
            },
            children: [0, 2].map(i => _jsx("button", {
              "aria-label": i ? '오른쪽 아래 모서리' : '왼쪽 위 모서리',
              className: i ? 'br' : 'tl',
              onPointerDown: e => {
                e.currentTarget.setPointerCapture(e.pointerId);
                dragging.current = i;
              }
            }, i))
          })]
        })
      }), _jsxs("div", {
        className: "row bounds-form",
        children: [_jsxs("label", {
          children: ["\uC694\uC77C", _jsx("select", {
            value: days,
            onChange: e => setDays(+e.target.value),
            children: [5, 6, 7].map(n => _jsxs("option", {
              value: n,
              children: ["\uC6D4\u2013", weekdays[n - 1]]
            }, n))
          })]
        }), _jsxs("label", {
          children: ["\uC2DC\uC791", _jsx("select", {
            value: first,
            onChange: e => setFirst(+e.target.value),
            children: range(last).map(n => _jsxs("option", {
              value: n,
              children: [n, "\uC2DC"]
            }, n))
          })]
        }), _jsxs("label", {
          children: ["\uB05D", _jsx("select", {
            value: last,
            onChange: e => setLast(+e.target.value),
            children: range(24 - first).map(n => n + first + 1).map(n => _jsxs("option", {
              value: n,
              children: [n, "\uC2DC"]
            }, n))
          })]
        })]
      }), _jsxs("button", {
        className: "primary full",
        onClick: detect,
        children: [_jsx(Icon, {
          name: "Sparkles"
        }), "\uC218\uC5C5 \uC2DC\uAC04 \uC77D\uAE30"]
      })]
    }), week && _jsxs(_Fragment, {
      children: [_jsxs("h3", {
        children: ["\uC778\uC2DD\uD55C \uACE0\uC815 \uC77C\uC815 ", lengthText(week.split('1').length - 1)]
      }), _jsx("div", {
        className: "detected",
        children: Array.from(weekdays).map((d, i) => {
          const blocks = Array.from(week.slice(i * perDay, (i + 1) * perDay).matchAll(/1+/g));
          return blocks.length ? _jsxs("p", {
            children: [_jsx("b", {
              children: d
            }), " ", blocks.map(b => clock(b.index) + '–' + clock(b.index + b[0].length)).join(', ')]
          }, d) : null;
        })
      }), _jsx("p", {
        children: "\uC801\uC6A9\uD558\uBA74 \uD3B8\uC9D1 \uC911\uC778 \uC2DC\uAC04\uD45C\uAC00 \uAD50\uCCB4\uB3FC\uC694. \uC798\uBABB \uC77D\uC740 \uCE78\uC740 \uC9C1\uC811 \uC218\uC815\uD55C \uB4A4 \uC800\uC7A5\uD558\uC138\uC694."
      }), _jsxs("div", {
        className: "row wrap",
        children: [image && _jsx("button", {
          className: "secondary",
          onClick: () => setWeek(''),
          children: "\uB2E4\uC2DC \uB9DE\uCD94\uAE30"
        }), _jsx("button", {
          className: "primary",
          onClick: () => apply(week),
          children: "\uD3B8\uC9D1 \uD654\uBA74\uC5D0 \uC801\uC6A9"
        })]
      })]
    }), error && _jsx("p", {
      role: "alert",
      children: error
    })]
  });
}
