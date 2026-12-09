document.documentElement.classList.add("js-ready");

document.addEventListener("DOMContentLoaded", () => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const loader = document.querySelector("#loader");
  const loaderBar = document.querySelector("#loader-progress");
  const loaderPercent = document.querySelector("#loader-percent");
  const navToggle = document.querySelector("#nav-toggle");
  const navLinks = document.querySelector("#nav-links");
  const year = document.querySelector("#year");
  if (year) year.textContent = new Date().getFullYear();
  let lenis = null;
  if (!reduceMotion && typeof window.Lenis === "function") {
    try {
      lenis = new window.Lenis({
        duration: 1.12,
        easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        wheelMultiplier: 0.9,
        touchMultiplier: 1.15,
        anchors: true
      });
      if (window.gsap) {
        if (window.ScrollTrigger) {
          gsap.registerPlugin(ScrollTrigger);
          lenis.on("scroll", ScrollTrigger.update);
        }
        gsap.ticker.add(time => lenis.raf(time * 1000));
        gsap.ticker.lagSmoothing(0);
      } else {
        const lenisFrame = time => {
          if (!lenis) return;
          lenis.raf(time);
          window.requestAnimationFrame(lenisFrame);
        };
        window.requestAnimationFrame(lenisFrame);
      }
      document.documentElement.classList.add("lenis");
    } catch (error) {
      lenis = null;
    }
  }
  const homeRoutes = [
    "index.html", "about.html", "services.html", "work.html", "contact.html",
    "brand-strategy.html", "digital-experiences.html", "creative-development.html",
    "commerce.html", "research-strategy.html", "noma.html", "offscript.html",
    "goodside.html", "journal.html", "field-notes.html", "faqs.html", "careers.html"
  ];
  const updateLoader = percent => {
    if (!loaderBar || !loaderPercent) return;
    const value = Math.max(0, Math.min(100, Math.round(percent)));
    loaderBar.style.width = `${value}%`;
    loaderPercent.textContent = String(value).padStart(2, "0");
  };
  const dismissLoader = () => {
    if (!loader || loader.classList.contains("is-hidden")) return;
    updateLoader(100);
    window.setTimeout(() => loader.classList.add("is-hidden"), reduceMotion ? 0 : 260);
  };
  if (loader && document.body.classList.contains("page-home")) {
    let alreadyWarmed = false;
    try { alreadyWarmed = sessionStorage.getItem("lixis-site-warmed-v3") === "yes"; } catch (_) {}
    if (alreadyWarmed) {
      loader.classList.add("is-hidden");
    } else {
      const imageUrlFromElement = element => {
        const candidates = (element.getAttribute("srcset") || "")
          .split(",")
          .map(item => {
            const parts = item.trim().split(/\s+/);
            return { url: parts[0], width: Number.parseInt(parts[1], 10) || 0 };
          })
          .filter(item => item.url && /^https?:|^assets\//.test(item.url));
        if (!candidates.length) return element.getAttribute("src") || "";
        candidates.sort((a, b) => a.width - b.width);
        const target = Math.min(3840, Math.max(1200, Math.round(window.innerWidth * (window.devicePixelRatio || 1))));
        return (candidates.find(item => item.width >= target) || candidates[candidates.length - 1]).url;
      };
      const fetchPage = async route => {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 6500);
        try {
          const response = await fetch(route, { cache: "force-cache", credentials: "same-origin", signal: controller.signal });
          if (!response.ok) throw new Error(`Unable to prepare ${route}`);
          return await response.text();
        } finally {
          window.clearTimeout(timeout);
        }
      };
      const decodeImage = source => new Promise(resolve => {
        const image = new Image();
        let settled = false;
        const finish = success => {
          if (settled) return;
          settled = true;
          resolve({ source, success });
        };
        image.onload = async () => {
          try { if (image.decode) await image.decode(); } catch (_) {}
          finish(image.naturalWidth > 0);
        };
        image.onerror = () => finish(false);
        image.src = source;
        if (image.complete) finish(image.naturalWidth > 0);
      });
      const warmSite = async () => {
        const pageResults = await Promise.allSettled(homeRoutes.map(fetchPage));
        const htmlDocuments = pageResults.filter(result => result.status === "fulfilled").map(result => result.value);
        let pageProgress = pageResults.length ? pageResults.filter(result => result.status === "fulfilled").length / pageResults.length : 1;
        updateLoader(pageProgress * 28);

        const imageSources = new Set();
        document.querySelectorAll("main img").forEach(image => {
          const source = imageUrlFromElement(image);
          if (source) imageSources.add(new URL(source, window.location.href).href);
        });
        htmlDocuments.forEach(markup => {
          const preparedDocument = new DOMParser().parseFromString(markup, "text/html");
          preparedDocument.querySelectorAll("main img").forEach(image => {
            const source = imageUrlFromElement(image);
            if (source) imageSources.add(new URL(source, window.location.href).href);
          });
        });

        const sources = Array.from(imageSources);
        let imageIndex = 0;
        let imagesFinished = 0;
        const concurrency = Math.min(4, Math.max(1, sources.length));
        const workers = Array.from({ length: concurrency }, async () => {
          while (imageIndex < sources.length) {
            const source = sources[imageIndex++];
            await decodeImage(source);
            imagesFinished += 1;
            updateLoader(28 + (sources.length ? imagesFinished / sources.length : 1) * 62);
          }
        });
        await Promise.all(workers);
        try {
          if (document.fonts && document.fonts.load) {
            await Promise.race([
              Promise.all([
                document.fonts.load('600 16px "Space Grotesk"'),
                document.fonts.load('400 12px "DM Mono"'),
                document.fonts.ready
              ]),
              new Promise(resolve => window.setTimeout(resolve, 1800))
            ]);
          }
        } catch (_) {}
        updateLoader(100);

        const pagesReady = pageResults.every(result => result.status === "fulfilled");
        if (pagesReady) {
          try { sessionStorage.setItem("lixis-site-warmed-v3", "yes"); } catch (_) {}
        }
        dismissLoader();
      };
      let warmupFinished = false;
      warmSite().catch(() => dismissLoader()).finally(() => { warmupFinished = true; });
      window.setTimeout(() => {
        if (!warmupFinished) dismissLoader();
      }, 10000);
    }
  }
  const progressFill = document.querySelector(".reading-progress > span");
  if (progressFill) {
    let progressFrame = 0;
    const paintProgress = () => {
      const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const percentage = Math.max(0, Math.min(1, window.scrollY / scrollable));
      progressFill.style.transform = `scaleX(${percentage})`;
      progressFrame = 0;
    };
    const scheduleProgress = () => {
      if (!progressFrame) progressFrame = window.requestAnimationFrame(paintProgress);
    };
    window.addEventListener("scroll", scheduleProgress, { passive: true });
    window.addEventListener("resize", scheduleProgress, { passive: true });
    scheduleProgress();
  }
  const closeMenu = () => {
    if (!navToggle || !navLinks) return;
    navToggle.setAttribute("aria-expanded", "false");
    navToggle.setAttribute("aria-label", "Open navigation");
    navLinks.classList.remove("mobile-open");
    document.body.classList.remove("menu-open");
  };
  if (navToggle && navLinks) {
    navToggle.addEventListener("click", () => {
      const isOpen = navToggle.getAttribute("aria-expanded") === "true";
      navToggle.setAttribute("aria-expanded", String(!isOpen));
      navToggle.setAttribute("aria-label", isOpen ? "Open navigation" : "Close navigation");
      navLinks.classList.toggle("mobile-open", !isOpen);
      document.body.classList.toggle("menu-open", !isOpen);
    });
    navLinks.querySelectorAll("a").forEach(link => link.addEventListener("click", closeMenu));
    document.addEventListener("keydown", event => { if (event.key === "Escape") closeMenu(); });
    window.addEventListener("resize", () => { if (window.innerWidth > 680) closeMenu(); });
  }
  const miniGlyph = document.querySelector("[data-mini-glyph]");
  if (miniGlyph) {
    const dotField = miniGlyph.querySelector(".hero-glyph-dots");
    if (dotField && !dotField.dataset.ready) {
      dotField.dataset.ready = "true";
      const dots = [];
      for (let index = 0; index < 49; index++) {
        const dot = document.createElement("i");
        const row = Math.floor(index / 7);
        const col = index % 7;
        if ((row === 0 && col >= 2 && col <= 4) || (row > 0 && row < 5 && (col === 1 || col === 5)) || (row === 5 && col >= 2 && col <= 4)) dot.classList.add("is-on");
        dotField.appendChild(dot);
        dots.push(dot);
      }
      miniGlyph.addEventListener("pointermove", event => {
        const rect = dotField.getBoundingClientRect();
        const col = Math.max(0, Math.min(6, Math.floor(((event.clientX - rect.left) / rect.width) * 7)));
        const row = Math.max(0, Math.min(6, Math.floor(((event.clientY - rect.top) / rect.height) * 7)));
        dots.forEach((dot, index) => {
          const distance = Math.hypot((index % 7) - col, Math.floor(index / 7) - row);
          dot.classList.toggle("is-hot", distance < 1.8);
        });
      }, { passive: true });
      miniGlyph.addEventListener("pointerleave", () => dots.forEach(dot => dot.classList.remove("is-hot")));
    }
  }

  const canvas = document.querySelector("#signal-canvas");
  if (canvas) {
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) {
      canvas.hidden = true;
    } else {
    let width = 0, height = 0, raf = 0;
    let pointerX = -10000, pointerY = -10000, pointerActive = false;
    const dpr = () => Math.min(window.devicePixelRatio || 1, 1.7);
    const spacing = 12;
    const magneticRadius = 190;
    const pointRows = [];

    const fitCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const ratio = dpr();
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      pointRows.length = 0;
      const lineCount = width < 600 ? 18 : 30;
      const sampleCount = Math.ceil(width / spacing) + 2;
      for (let line = 0; line < lineCount; line++) {
        pointRows.push(Array.from({ length: sampleCount }, () => ({ x: 0, y: 0, dx: 0, dy: 0, vx: 0, vy: 0 })));
      }
    };

    const trackPointer = event => {
      const rect = canvas.getBoundingClientRect();
      pointerX = event.clientX - rect.left;
      pointerY = event.clientY - rect.top;
      pointerActive = pointerX >= -magneticRadius && pointerX <= width + magneticRadius &&
        pointerY >= -magneticRadius && pointerY <= height + magneticRadius;
    };
    const releasePointer = () => { pointerActive = false; };

    fitCanvas();
    const draw = time => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      const lineCount = pointRows.length;
      const elapsed = time * 0.001;
      const radiusSq = magneticRadius * magneticRadius;

      for (let i = 0; i < lineCount; i++) {
        const points = pointRows[i];
        const baseY = height * .12 + i * (height * .78 / Math.max(lineCount, 1));
        const amplitude = 14 + i * .75;
        ctx.beginPath();

        for (let j = 0; j < points.length; j++) {
          const point = points[j];
          const baseX = j * spacing;
          const nx = baseX / Math.max(width, 1);
          const wave = Math.sin(nx * 8.3 + elapsed * .22 + i * .18) * amplitude;
          const wave2 = Math.cos(nx * 3.1 - elapsed * .16 + i * .23) * 8;
          const homeY = baseY + wave + wave2;

          let targetX = 0;
          let targetY = 0;
          if (pointerActive) {
            const vx = pointerX - baseX;
            const vy = pointerY - homeY;
            const distanceSq = vx * vx + vy * vy;
            if (distanceSq < radiusSq) {
              const distance = Math.sqrt(distanceSq);
              const proximity = 1 - distance / magneticRadius;
              const pull = proximity * proximity * .42;
              targetX = vx * pull;
              targetY = vy * pull;
            }
          }
          point.vx += (targetX - point.dx) * .105;
          point.vy += (targetY - point.dy) * .105;
          point.vx *= .78;
          point.vy *= .78;
          point.dx += point.vx;
          point.dy += point.vy;

          const drawX = baseX + point.dx;
          const drawY = homeY + point.dy;
          if (j === 0) ctx.moveTo(drawX, drawY);
          else ctx.lineTo(drawX, drawY);
        }

        ctx.strokeStyle = i % 7 === 0 ? "rgba(170,160,255,.46)" : "rgba(242,240,233,.12)";
        ctx.lineWidth = i % 7 === 0 ? 1.1 : .65;
        ctx.stroke();
      }

      if (!reduceMotion) raf = window.requestAnimationFrame(draw);
    };

    if (reduceMotion) draw(0);
    else raf = window.requestAnimationFrame(draw);
    window.addEventListener("resize", fitCanvas, { passive: true });
    window.addEventListener("pointermove", trackPointer, { passive: true });
    window.addEventListener("pointerout", event => {
      if (!event.relatedTarget) releasePointer();
    }, { passive: true });
    window.addEventListener("blur", releasePointer);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) window.cancelAnimationFrame(raf);
      else if (!reduceMotion) raf = window.requestAnimationFrame(draw);
    });
    }
  }
  const startMotion = () => {
    if (reduceMotion || !window.gsap) {
      document.querySelectorAll(".reveal").forEach(el => { el.style.opacity = "1"; el.style.transform = "none"; });
      document.querySelectorAll(".belief-loop path, .art-loop path, .approach-scribble path").forEach(p => { p.style.strokeDashoffset = "0"; });
      return;
    }
    if (window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

    if (document.querySelector(".hero-display")) {
      gsap.from(".hero-word", { yPercent: 115, opacity: 0, duration: 1.05, stagger: .13, delay: .1, ease: "power4.out" });
      gsap.from(".hero-overline", { y: 18, opacity: 0, duration: .7, delay: .2 });
      gsap.to(".belief-loop path", { strokeDashoffset: 0, duration: 1.5, scrollTrigger: { trigger: ".belief-section", start: "top 75%", once: true } });
    }

    if (window.ScrollTrigger) {
      gsap.utils.toArray(".reveal").forEach(el => {
        if (el.closest(".home-hero") && !el.classList.contains("hero-overline")) return;
        gsap.fromTo(el, { y: 22, opacity: 0 }, {
          y: 0, opacity: 1, duration: .75, ease: "power2.out", immediateRender: false,
          scrollTrigger: { trigger: el, start: "top 89%", once: true }
        });
      });
      ScrollTrigger.refresh();
    } else {
      gsap.to(".reveal", { y: 0, opacity: 1, duration: .7, stagger: .04 });
    }
  };
  window.setTimeout(startMotion, 100);
  const cursorDot = document.querySelector("#cursor-dot");
  const cursorRing = document.querySelector("#cursor-ring");
  const cursorCaption = document.querySelector("#cursor-caption");
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  if (cursorDot && cursorRing && finePointer) {
    document.body.classList.add("cursor-active");
    let mouseX = window.innerWidth * 0.5;
    let mouseY = window.innerHeight * 0.5;
    let ringX = mouseX, ringY = mouseY;
    let cursorRaf = 0;
    const moveCursor = event => {
      mouseX = event.clientX;
      mouseY = event.clientY;
      cursorDot.classList.add("is-visible");
      cursorRing.classList.add("is-visible");
      cursorDot.style.left = `${mouseX}px`;
      cursorDot.style.top = `${mouseY}px`;
      if (reduceMotion) {
        ringX = mouseX; ringY = mouseY;
        cursorRing.style.left = `${ringX}px`;
        cursorRing.style.top = `${ringY}px`;
      } else if (!cursorRaf) {
        cursorRaf = window.requestAnimationFrame(followCursor);
      }
    };
    const followCursor = () => {
      ringX += (mouseX - ringX) * 0.19;
      ringY += (mouseY - ringY) * 0.19;
      cursorRing.style.left = `${ringX}px`;
      cursorRing.style.top = `${ringY}px`;
      if (Math.abs(mouseX - ringX) > 0.3 || Math.abs(mouseY - ringY) > 0.3) {
        cursorRaf = window.requestAnimationFrame(followCursor);
      } else {
        cursorRaf = 0;
      }
    };
    window.addEventListener("pointermove", moveCursor, { passive: true });
    document.addEventListener("pointerleave", () => {
      cursorDot.classList.remove("is-visible");
      cursorRing.classList.remove("is-visible");
    });
    document.addEventListener("pointerenter", () => {
      cursorDot.classList.add("is-visible");
      cursorRing.classList.add("is-visible");
    });
    document.addEventListener("pointerdown", () => cursorRing.classList.add("is-pressing"));
    document.addEventListener("pointerup", () => cursorRing.classList.remove("is-pressing"));
    document.querySelectorAll("a, button, input, select, textarea, [data-cursor]").forEach(element => {
      element.addEventListener("pointerenter", () => {
        const text = element.dataset.cursor || (element.matches("input, select, textarea") ? "TYPE" :
          element.closest(".project, .case-row") ? "VIEW ↗" : element.tagName === "BUTTON" ? "SELECT" : "OPEN ↗");
        cursorCaption.textContent = text;
        cursorRing.classList.add("is-active");
      });
      element.addEventListener("pointerleave", () => cursorRing.classList.remove("is-active"));
    });
  }
  const filterButtons = document.querySelectorAll("[data-filter]");
  const caseRows = document.querySelectorAll(".case-row[data-category]");
  filterButtons.forEach(button => {
    button.addEventListener("click", () => {
      const filter = button.dataset.filter;
      filterButtons.forEach(item => {
        item.classList.toggle("active", item === button);
        item.setAttribute("aria-pressed", String(item === button));
      });
      caseRows.forEach(row => {
        row.hidden = filter !== "all" && row.dataset.category !== filter;
      });
    });
    button.setAttribute("aria-pressed", String(button.classList.contains("active")));
  });
  const contactForm = document.querySelector("#contact-form");
  if (contactForm) {
    contactForm.addEventListener("submit", event => {
      event.preventDefault();
      if (!contactForm.reportValidity()) return;
      const formData = new FormData(contactForm);
      const name = String(formData.get("name") || "").trim();
      const email = String(formData.get("email") || "").trim();
      const company = String(formData.get("company") || "").trim();
      const project = String(formData.get("project") || "").trim();
      const budget = String(formData.get("budget") || "Not specified").trim();
      const message = String(formData.get("message") || "").trim();
      const subject = encodeURIComponent(`New project enquiry — ${name}`);
      const body = encodeURIComponent(
        `Name: ${name}\nEmail: ${email}\nCompany: ${company || "Not specified"}\nProject: ${project}\nBudget: ${budget}\n\nProject details:\n${message}`
      );
      const note = document.querySelector("#form-note");
      if (note) note.textContent = "YOUR EMAIL APP SHOULD OPEN WITH THE BRIEF READY TO SEND. IF NOT, EMAIL HELLO@LIXIS.STUDIO DIRECTLY.";
      window.location.href = `mailto:hello@lixis.studio?subject=${subject}&body=${body}`;
    });
  }
  if (window.gsap && !reduceMotion) {
    document.querySelectorAll(".vertical-type span, .vertical-reveal > span").forEach((line) => {
      gsap.fromTo(line, { yPercent: 115 }, {
        yPercent: 0, duration: .8, ease: "power3.out", immediateRender: false,
        scrollTrigger: { trigger: line.parentElement, start: "top 88%", once: true }
      });
    });
  } else {
    document.querySelectorAll(".vertical-type span, .vertical-reveal > span").forEach(line => line.style.transform = "translateY(0)");
  }
  const pigmentCanvas = document.querySelector("#pigment-canvas");
  if (pigmentCanvas && window.THREE) {
    let pigmentRenderer, pigmentScene, pigmentCamera, pigmentMaterial, pigmentFrame;
    try {
      const THREE = window.THREE;
      pigmentRenderer = new THREE.WebGLRenderer({ canvas: pigmentCanvas, alpha: true, antialias: false, powerPreference: "low-power" });
      pigmentRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
      pigmentRenderer.setClearColor(0x000000, 0);
      pigmentScene = new THREE.Scene();
      pigmentCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      pigmentMaterial = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: { value: 0 }, uResolution: { value: new THREE.Vector2(1, 1) } },
        vertexShader: `
          varying vec2 vUv;
          void main(){ vUv = uv; gl_Position = vec4(position, 1.0); }
        `,
        fragmentShader: `
          precision highp float;
          uniform float uTime;
          uniform vec2 uResolution;
          varying vec2 vUv;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453123); }
          float noise(vec2 p){
            vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
            return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y);
          }
          float fbm(vec2 p){
            float v = 0.0; float a = 0.5;
            for(int i=0;i<5;i++){ v += a*noise(p); p*=2.03; a*=0.5; }
            return v;
          }
          void main(){
            vec2 uv = vUv;
            vec2 p = uv * vec2(uResolution.x / max(uResolution.y,1.0), 1.0);
            float t = uTime * 0.035;
            vec2 driftA = vec2(t, -t*0.42);
            vec2 driftB = vec2(-t*0.36, t*0.61);
            float broad = fbm(p*2.2 + driftA);
            float fine = fbm(p*4.5 - driftB + broad*0.7);
            float blueBloom = smoothstep(0.40,0.82,fbm(p*2.4 + vec2(-0.8,0.3) + driftB));
            float coralBloom = smoothstep(0.47,0.86,fbm(p*2.9 + vec2(1.2,-0.4) - driftA));
            float pigmentEdge = smoothstep(0.28,0.74, broad*0.63 + fine*0.37);
            vec3 violet = vec3(0.35,0.27,0.94);
            vec3 coral = vec3(1.0,0.34,0.22);
            vec3 pearl = vec3(0.96,0.92,0.84);
            vec3 color = mix(violet, coral, coralBloom*0.72);
            color = mix(color, pearl, smoothstep(0.48,0.88,fine)*0.2);
            float shape = max(blueBloom*0.72, coralBloom*0.62) * pigmentEdge;
            float grain = (noise(uv*uResolution*0.22)-0.5)*0.05;
            float alpha = clamp(shape*0.53 + grain, 0.0, 0.58);
            gl_FragColor = vec4(color + grain, alpha);
          }
        `
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pigmentMaterial);
      pigmentScene.add(plane);
      const resizePigment = () => {
        const rect = pigmentCanvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        pigmentRenderer.setSize(rect.width, rect.height, false);
        pigmentMaterial.uniforms.uResolution.value.set(rect.width, rect.height);
      };
      resizePigment();
      if ("ResizeObserver" in window) new ResizeObserver(resizePigment).observe(pigmentCanvas.parentElement);
      else window.addEventListener("resize", resizePigment, { passive: true });
      let pigmentVisible = false;
      const renderPigment = time => {
        if (!pigmentVisible || document.hidden) {
          pigmentFrame = 0;
          return;
        }
        pigmentMaterial.uniforms.uTime.value = time * 0.001;
        pigmentRenderer.render(pigmentScene, pigmentCamera);
        if (!reduceMotion) pigmentFrame = window.requestAnimationFrame(renderPigment);
      };
      const startPigment = () => {
        if (!pigmentVisible || document.hidden) return;
        if (reduceMotion) renderPigment(0);
        else if (!pigmentFrame) pigmentFrame = window.requestAnimationFrame(renderPigment);
      };
      if ("IntersectionObserver" in window) {
        const pigmentObserver = new IntersectionObserver(entries => {
          pigmentVisible = entries.some(entry => entry.isIntersecting);
          if (!pigmentVisible && pigmentFrame) {
            window.cancelAnimationFrame(pigmentFrame);
            pigmentFrame = 0;
          }
          startPigment();
        }, { threshold: 0.05 });
        pigmentObserver.observe(pigmentCanvas);
      } else {
        pigmentVisible = true;
        startPigment();
      }
      document.addEventListener("visibilitychange", () => {
        if (document.hidden && pigmentFrame) {
          window.cancelAnimationFrame(pigmentFrame);
          pigmentFrame = 0;
        } else {
          startPigment();
        }
      });
      document.querySelector(".pigment-section")?.classList.add("pigment-webgl-ready");
    } catch (error) {
      if (pigmentRenderer) pigmentRenderer.dispose();
      console.warn("Lixis pigment background fallback:", error);
    }
  }

  const kineticSection = document.querySelector(".kinetic-object-section");
  const kineticCard = document.querySelector("#kinetic-model-card");
  const modelCanvas = document.querySelector("#kinetic-model-canvas");
  const modelFallback = document.querySelector("#kinetic-model-fallback");

  if (modelCanvas && kineticCard && window.THREE) {
    const THREE = window.THREE;
    let renderer = null;
    let scene = null;
    let camera = null;
    let sculpture = null;
    let shaderMaterial = null;
    let wireShell = null;
    let core = null;
    let animationFrame = 0;
    let visible = false;
    let pointerActive = false;
    let pointerTargetX = 0;
    let pointerTargetY = 0;
    let pointerX = 0;
    let pointerY = 0;

    try {
      renderer = new THREE.WebGLRenderer({
        canvas: modelCanvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance"
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setClearColor(0x000000, 0);
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
      camera.position.set(0, 0, 6.6);
      sculpture = new THREE.Group();
      scene.add(sculpture);

      const ambient = new THREE.AmbientLight(0x77738f, 0.55);
      const key = new THREE.DirectionalLight(0xffe4d4, 1.8);
      const violetRim = new THREE.DirectionalLight(0x796bff, 1.25);
      const coralRim = new THREE.PointLight(0xff654a, 22, 18, 2);
      key.position.set(-4.5, 5.5, 7);
      violetRim.position.set(4.5, 2.8, -3.5);
      coralRim.position.set(2.4, -2.2, 4.2);
      scene.add(ambient, key, violetRim, coralRim);

      shaderMaterial = new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uPointer: { value: new THREE.Vector2(0, 0) }
        },
        vertexShader: `
          uniform float uTime;
          varying vec2 vUv;
          varying vec3 vNormal;
          varying vec3 vViewPosition;
          varying vec3 vLocalPosition;
          void main() {
            vUv = uv;
            vec3 p = position;
            float waveA = sin(position.y * 5.2 + uTime * 0.72);
            float waveB = cos(position.x * 4.1 - uTime * 0.52);
            float ripple = waveA * waveB * 0.048;
            p += normal * ripple;
            vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vViewPosition = -mvPosition.xyz;
            vLocalPosition = p;
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec2 uPointer;
          varying vec2 vUv;
          varying vec3 vNormal;
          varying vec3 vViewPosition;
          varying vec3 vLocalPosition;
          void main() {
            vec3 normalDirection = normalize(vNormal);
            vec3 viewDirection = normalize(vViewPosition);
            vec3 lightDirection = normalize(vec3(-0.45 + uPointer.x * 0.7, 0.8 + uPointer.y * 0.45, 0.9));
            float diffuse = max(dot(normalDirection, lightDirection), 0.0);
            float fresnel = pow(1.0 - max(dot(normalDirection, viewDirection), 0.0), 2.1);
            float sweep = 0.5 + 0.5 * sin(vLocalPosition.x * 2.7 - vLocalPosition.z * 3.2 + uTime * 0.62 + uPointer.x * 1.6);
            float contour = 0.5 + 0.5 * sin(vUv.y * 110.0 + sin(vUv.x * 15.0 + uTime) * 1.8);
            vec3 violet = vec3(0.30, 0.23, 1.0);
            vec3 coral = vec3(1.0, 0.29, 0.2);
            vec3 lavender = vec3(0.72, 0.67, 1.0);
            vec3 pearl = vec3(0.94, 0.92, 1.0);
            vec3 color = mix(violet, coral, smoothstep(0.12, 0.88, sweep));
            color = mix(color, lavender, clamp(fresnel * 0.92, 0.0, 1.0));
            color = mix(color, pearl, clamp(diffuse * 0.3, 0.0, 0.35));
            float edge = smoothstep(0.2, 0.95, fresnel + contour * 0.12);
            float alpha = clamp(0.27 + edge * 0.6 + contour * 0.05, 0.0, 0.96);
            gl_FragColor = vec4(color, alpha);
          }
        `
      });

      const knot = new THREE.Mesh(
        new THREE.TorusKnotGeometry(1.16, 0.31, 300, 28, 2, 5),
        shaderMaterial
      );
      sculpture.add(knot);

      const shellMaterial = new THREE.MeshBasicMaterial({
        color: 0xaaa0ff,
        wireframe: true,
        transparent: true,
        opacity: 0.18
      });
      wireShell = new THREE.Mesh(new THREE.IcosahedronGeometry(1.82, 2), shellMaterial);
      sculpture.add(wireShell);

      core = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.28, 2),
        new THREE.MeshStandardMaterial({
          color: 0xff684a,
          metalness: 0.7,
          roughness: 0.22,
          emissive: 0x401009,
          emissiveIntensity: 0.6
        })
      );
      sculpture.add(core);

      const orbitOne = new THREE.Mesh(
        new THREE.TorusGeometry(2.05, 0.007, 5, 200),
        new THREE.MeshBasicMaterial({ color: 0x8e82ff, transparent: true, opacity: 0.48 })
      );
      orbitOne.rotation.set(0.85, 0.2, 0.36);
      sculpture.add(orbitOne);

      const orbitTwo = new THREE.Mesh(
        new THREE.TorusGeometry(2.18, 0.005, 5, 200),
        new THREE.MeshBasicMaterial({ color: 0xff684a, transparent: true, opacity: 0.52 })
      );
      orbitTwo.rotation.set(-0.55, 0.9, -0.25);
      sculpture.add(orbitTwo);

      const orbMaterial = new THREE.MeshPhysicalMaterial({
        color: 0xf2eaff,
        metalness: 0.85,
        roughness: 0.12,
        clearcoat: 1,
        clearcoatRoughness: 0.08
      });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 32, 24), orbMaterial);
      orb.position.set(1.82, 0.92, 0.28);
      sculpture.add(orb);

      const resizeModel = () => {
        if (!renderer || !camera) return;
        const bounds = kineticCard.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return;
        renderer.setSize(bounds.width, bounds.height, false);
        camera.aspect = bounds.width / bounds.height;
        camera.updateProjectionMatrix();
      };
      resizeModel();
      if ("ResizeObserver" in window) {
        new ResizeObserver(resizeModel).observe(kineticCard);
      } else {
        window.addEventListener("resize", resizeModel, { passive: true });
      }

      kineticCard.addEventListener("pointermove", event => {
        const bounds = kineticCard.getBoundingClientRect();
        pointerTargetX = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
        pointerTargetY = -((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
        pointerActive = true;
      }, { passive: true });
      kineticCard.addEventListener("pointerleave", () => {
        pointerTargetX = 0;
        pointerTargetY = 0;
        pointerActive = false;
      });
      kineticCard.addEventListener("pointerdown", () => {
        if (window.gsap && !reduceMotion) {
          gsap.fromTo(sculpture.scale, { x: 1, y: 1, z: 1 }, {
            x: 1.07, y: 1.07, z: 1.07, duration: 0.22, yoyo: true, repeat: 1, ease: "power2.out"
          });
        }
      });

      if (modelFallback) modelFallback.classList.add("fallback-hidden");
      kineticCard.classList.add("model-ready");

      const renderModel = time => {
        if (!renderer || !visible) return;
        const seconds = time * 0.001;
        pointerX += (pointerTargetX - pointerX) * 0.065;
        pointerY += (pointerTargetY - pointerY) * 0.065;
        shaderMaterial.uniforms.uTime.value = seconds;
        shaderMaterial.uniforms.uPointer.value.set(pointerX, pointerY);
        if (!reduceMotion) {
          sculpture.rotation.y += 0.0018 + pointerX * 0.0014;
          sculpture.rotation.x += (pointerY * 0.16 - sculpture.rotation.x) * 0.025;
          sculpture.rotation.z += (-pointerX * 0.035 - sculpture.rotation.z) * 0.018;
          wireShell.rotation.y -= 0.0009;
          wireShell.rotation.z += 0.0007;
          core.rotation.x += 0.006;
          core.rotation.y -= 0.008;
          orb.position.y = 0.92 + Math.sin(seconds * 0.8) * 0.08;
        } else if (pointerActive) {
          sculpture.rotation.y = pointerX * 0.18;
          sculpture.rotation.x = pointerY * 0.16;
        }
        renderer.render(scene, camera);
        if (!reduceMotion) animationFrame = window.requestAnimationFrame(renderModel);
      };

      if ("IntersectionObserver" in window) {
        const visibilityObserver = new IntersectionObserver(entries => {
          visible = entries.some(entry => entry.isIntersecting);
          if (visible && !reduceMotion && !animationFrame) animationFrame = window.requestAnimationFrame(renderModel);
          if (!visible && animationFrame) {
            window.cancelAnimationFrame(animationFrame);
            animationFrame = 0;
          }
          if (visible && reduceMotion) renderModel(0);
        }, { threshold: 0.04 });
        visibilityObserver.observe(kineticCard);
      } else {
        visible = true;
        if (reduceMotion) renderModel(0);
        else animationFrame = window.requestAnimationFrame(renderModel);
      }

      if (window.gsap && window.ScrollTrigger && kineticSection) {
        gsap.registerPlugin(ScrollTrigger);
        const modelTimeline = gsap.timeline({
          scrollTrigger: {
            trigger: kineticSection,
            start: "top top",
            end: "bottom bottom",
            scrub: 1.2,
            invalidateOnRefresh: true
          }
        });
        modelTimeline
          .fromTo(kineticCard, { x: "7vw", y: "4vh", scale: 0.86, rotation: -2, opacity: 0.58 },
            { x: "0vw", y: "0vh", scale: 1, rotation: 0, opacity: 1, ease: "none", duration: 0.58 }, 0)
          .to(kineticCard, { x: "-7vw", y: "-3vh", scale: 0.56, rotation: 3, opacity: 0, ease: "power1.in", duration: 0.42 }, 0.58)
          .to(sculpture.rotation, { y: Math.PI * 0.9, x: 0.2, ease: "none", duration: 1 }, 0);
      }

      document.addEventListener("visibilitychange", () => {
        if (document.hidden && animationFrame) {
          window.cancelAnimationFrame(animationFrame);
          animationFrame = 0;
        } else if (!document.hidden && visible && !reduceMotion && !animationFrame) {
          animationFrame = window.requestAnimationFrame(renderModel);
        }
      });
    } catch (error) {
      kineticCard.classList.add("model-failed");
      if (renderer) renderer.dispose();
    }
  } else if (kineticCard) {
    kineticCard.classList.add("model-failed");
  }
  document.querySelectorAll("img").forEach(image => {
    const wrapper = image.closest(".project-media, .case-image, .case-detail-image, .about-image-band, .services-photo-band, .studio-wall-image, .journal-feature, .article-hero-image, .article-inline-image, .subpage-image, .careers-image, .case-image-pair figure, .watercolour-main") || image.parentElement;
    const markLoaded = () => {
      image.classList.add("image-ready");
      if (wrapper) wrapper.classList.remove("image-fallback-host");
    };
    const markFailed = () => {
      image.classList.add("image-failed");
      image.setAttribute("aria-label", image.alt || "Image unavailable");
      if (wrapper) {
        wrapper.classList.add("image-fallback-host");
        wrapper.setAttribute("data-image-fallback", "LIXIS / VISUAL UNAVAILABLE");
      }
    };
    if (image.complete && image.naturalWidth > 0) markLoaded();
    else {
      image.addEventListener("load", markLoaded, { once: true });
      image.addEventListener("error", markFailed, { once: true });
    }
  });


});
