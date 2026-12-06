(() => {
  "use strict";
  const looks = window.ODALINE_LOOKS;
  const panels = window.OdalinePanels;
  const stage = document.querySelector(".stage");
  const rail = document.querySelector(".rail");
  const track = document.querySelector(".rail-track");
  const progress = document.querySelector(".progress");
  const cursor = document.querySelector(".drag-cursor");
  const compact = matchMedia("(max-width:760px)");
  const reduceMotion = matchMedia("(prefers-reduced-motion:reduce)");
  const count = looks.length;
  const wrap = value => (value % count + count) % count;
  const pad = number => String(number).padStart(2, "0");
  let position = 4;
  let target = position;
  let selected = -1;
  let animation = 0;
  let lastFrame = 0;
  let viewport = {};
  let cardSize = 0;
  let foregroundScale = 1;
  let drag;
  let suppressClickUntil = 0;
  const dots = [], groups = [], figures = [];
  const offsets = [0];
  const currency = new Intl.NumberFormat("en-IE", {style:"currency",currency:"EUR",maximumFractionDigits:0});
  const title = document.querySelector(".look-title");
  const counter = document.querySelector(".look-count");
  const between = (a,b,t) => a + (b-a)*t;
  function fitForeground(rect) {
    return compact.matches ? Math.min(rect.height/785, rect.width/440) : rect.height/691;
  }
  function configurePhoto(image, small, large, smallWidth, largeWidth, displayWidth) {
    image.decoding = "async";
    image.sizes = Math.ceil(displayWidth) + "px";
    image.srcset = small + " " + smallWidth + "w, " + large + " " + largeWidth + "w";
    image.src = large;
  }

  function button(className, label, icon) {
    const node = document.createElement("button");
    node.type = "button";
    node.className = className;
    node.setAttribute("aria-label", label);
    if (icon) node.innerHTML = '<i aria-hidden="true" class="icon ' + icon + '-icon"></i>';
    return node;
  }
  function makeCard(product) {
    const card = document.createElement("article");
    card.className = "product-card";
    const photo = button("product-photo", "View " + product.name);
    const image = new Image();
    image.alt = product.name;
    configurePhoto(image, product.thumbnail, product.image, 600, 1200, initialCardWidth);
    image.draggable = false;
    photo.append(image);
    const favorite = button("favorite", "Save " + product.name, "heart");
    favorite.setAttribute("aria-pressed", panels.isFavorite(product));
    favorite.addEventListener("click", () => panels.toggleFavorite(product));
    const caption = button("card-caption", "View " + product.name);
    const name = document.createElement("span");
    name.className = "product-name";
    name.textContent = product.name;
    const price = document.createElement("span");
    price.className = "price";
    price.textContent = currency.format(product.price);
    caption.append(name,price);
    const add = button("add-product", "Shop " + product.name, "plus");
    for (const node of [photo, caption, add]) node.addEventListener("click", () => panels.open("product", product));
    card.append(photo, favorite, caption, add);
    return card;
  }
  const initialCardWidth = compact.matches ? Math.max(124, rail.clientWidth/2.9) : rail.clientWidth;
  const initialModelWidth = 334 * fitForeground(stage.getBoundingClientRect());
  looks.forEach((look,index) => {
    const group = document.createElement("div");
    group.className = "rail-group";
    look.products.forEach(product => group.append(makeCard(product)));
    track.append(group);
    groups.push(group);
    offsets.push(offsets[index] + look.products.length);
    const fig = new Image();
    fig.className = "figure";
    fig.alt = "";
    fig.draggable = false;
    fig.fetchPriority = index === 4 ? "high" : "auto";
    configurePhoto(fig, look.modelPreview, look.model, 668, 1336, initialModelWidth);
    document.querySelector(".lineup").append(fig);
    figures.push(fig);
    const dot = button("", "Look " + pad(look.number) + " — " + look.name);
    dot.addEventListener("click", () => go(index));
    progress.append(dot);
    dots.push(dot);
  });

  // Coordinates of the receding runway in units of stage width and height.
  // The first point is just outside the frame, the second is the featured look.
  const anchors = [
    [-.23,1.17,1.57,0,1],[.324,.91,1,0,1],[.547,.81,.668,.2,1],
    [.686,.73,.477,1.2,.95],[.787,.697,.392,3.5,.63],
    [.861,.677,.351,5.2,.36],[.926,.655,.317,6.6,.18],
    [.972,.643,.295,6.8,0],[1.035,.62,.27,8,0]
  ];
  function sample(depth,column) {
    const slot = Math.floor(depth) + 1;
    const fraction = depth - Math.floor(depth);
    const start = anchors[slot][column], end = anchors[slot+1][column];
    const tangentA = (end - anchors[Math.max(0,slot-1)][column]) / 2;
    const tangentB = (anchors[Math.min(anchors.length-1,slot+2)][column] - start) / 2;
    const t2 = fraction*fraction, t3 = t2*fraction;
    return (2*t3-3*t2+1)*start+(t3-2*t2+fraction)*tangentA+(-2*t3+3*t2)*end+(t3-t2)*tangentB;
  }
  const totalPieces = offsets[count];
  function piecePosition(value) {
    const index = Math.floor(value), current = wrap(index);
    return Math.floor(index/count)*totalPieces + offsets[current] + (value-index)*looks[current].products.length;
  }
  function fromPiecePosition(value) {
    const turns = Math.floor(value/totalPieces), piece = value - turns*totalPieces;
    const index = offsets.findIndex((offset,i) => i < count && piece < offsets[i+1]);
    return turns*count + index + (piece-offsets[index])/looks[index].products.length;
  }
  function render() {
    const mobile = compact.matches;
    const {width,height} = viewport;
    const anchor = piecePosition(position);
    figures.forEach((fig,index) => {
      const depth = wrap(index-position+1)-1;
      const visible = depth < 6;
      fig.style.visibility = visible ? "visible" : "hidden";
      if (visible) {
        const fractionX = sample(depth,0);
        const x = (mobile ? fractionX * .98 - .025 : fractionX) * width;
        const y = (sample(depth,1) - (mobile ? .065 : 0)) * height;
        const perspective = sample(depth,2);
        const scale = perspective * foregroundScale;
        fig.style.transform = "translate3d("+(x-167*scale)+"px,"+(y-579*scale)+"px,0) scale("+perspective+")";
        fig.style.zIndex = 10-Math.floor(depth+1);
        const blur = Math.max(0,sample(depth,3)) * Math.min(1.45,height/691);
        fig.style.filter = blur ? "blur("+(blur/perspective)+"px)" : "none";
        const exitFade = Math.min(1,Math.max(0,(depth+1)/.3));
        fig.style.opacity = Math.max(0,Math.min(1,sample(depth,4))) * exitFade;
      }
      let start = offsets[index] - anchor;
      // Keep a group's trailing cards until the last one clears the viewport.
      start -= Math.floor((start+looks[index].products.length)/totalPieces)*totalPieces;
      if(start < -looks[index].products.length + .00001) start += totalPieces;
      const displacement = start * cardSize;
      const extent = mobile ? rail.clientWidth : rail.clientHeight;
      const group = groups[index];
      const onScreen = displacement < extent && displacement+looks[index].products.length*cardSize > 0;
      group.style.visibility = onScreen ? "visible" : "hidden";
      group.style.transform = mobile ? "translate3d("+displacement+"px,0,0)" : "translate3d(0,"+displacement+"px,0)";
      Array.from(group.children).forEach((card,i) => {
        const edge = displacement+i*cardSize;
        card.inert = !onScreen || edge >= extent || edge+cardSize <= 0;
      });
    });
    const active = wrap(Math.round(position));
    if (active !== selected) {
      selected = active;
      title.textContent = looks[active].name;
      counter.textContent = "Look " + pad(looks[active].number);
      dots.forEach((dot,i) => dot.setAttribute("aria-current",i === active));
    }
  }
  function measure() {
    viewport = stage.getBoundingClientRect();
    foregroundScale = fitForeground(viewport);
    const modelWidth = 334 * foregroundScale;
    const modelSlot = Math.ceil(modelWidth) + "px";
    // Paint the focused model at its displayed size. Only the perspective changes during a drag.
    figures.forEach(fig => {
      fig.style.width = modelWidth + "px";
      fig.style.height = (642 * foregroundScale) + "px";
      if (fig.sizes !== modelSlot) fig.sizes = modelSlot;
    });
    cardSize = compact.matches ? Math.max(124, rail.clientWidth/2.9) : rail.clientWidth*1.013;
    rail.style.setProperty("--card-size",cardSize+"px");
    const productSlot = Math.ceil(compact.matches ? cardSize : rail.clientWidth) + "px";
    rail.querySelectorAll(".product-photo img").forEach(image => {
      if (image.sizes !== productSlot) image.sizes = productSlot;
    });
    render();
  }
  function frame(now) {
    const dt = lastFrame ? Math.min(48, now-lastFrame) : 16;
    lastFrame = now;
    const fraction = reduceMotion.matches ? 1 : 1 - Math.exp(-dt/(drag ? 48 : 105));
    position = between(position,target,fraction);
    if (Math.abs(position-target) < .0004) position = target;
    render();
    if (position !== target) animation = requestAnimationFrame(frame);
    else {animation = 0;lastFrame = 0;}
  }
  function move(value) {
    target = value;
    if (!animation) animation = requestAnimationFrame(frame);
  }
  function go(index) {
    let difference = wrap(index - wrap(target) + count/2) - count/2;
    move(target + difference);
  }
  window.OdalineRunway = {go, get activeLook(){return looks[selected];}};
  function pointerStart(event) {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClickUntil = 0;
    if (event.target.closest(".look-foot")) return;
    const inRail = event.currentTarget === rail;
    drag = {id:event.pointerId, node:event.currentTarget, inRail, startX:event.clientX,startY:event.clientY,
      position, startTime:performance.now(), moved:false};
  }
  function pointerMove(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX-drag.startX, dy = event.clientY-drag.startY;
    const delta = drag.inRail ? (compact.matches ? dx : dy) : Math.abs(dx) >= Math.abs(dy) ? dx : dy;
    if (!drag.moved && Math.abs(delta)<5) return;
    if (!drag.moved) {
      drag.node.setPointerCapture(event.pointerId);
      drag.moved = true;
      if (!drag.inRail) stage.classList.add("is-dragging");
    }
    if (drag.inRail) move(fromPiecePosition(piecePosition(drag.position)-delta/cardSize));
    else move(drag.position - delta/Math.max(100,viewport.width*.32));
  }
  function pointerEnd(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const gesture = drag;
    drag = undefined;
    stage.classList.remove("is-dragging");
    if (!gesture.moved) return;
    suppressClickUntil = performance.now()+200;
    if (gesture.node.hasPointerCapture(event.pointerId)) gesture.node.releasePointerCapture(event.pointerId);
    if (!gesture.inRail) {
      const distance = target-gesture.position;
      const flick = performance.now()-gesture.startTime < 450 && Math.abs(distance)>.13;
      const settled = Math.round(target);
      move(flick && settled === Math.round(gesture.position) ? settled+Math.sign(distance) : settled);
    }
  }
  [stage,rail].forEach(node => {
    node.addEventListener("pointerdown",pointerStart);
    node.addEventListener("dragstart",e => e.preventDefault());
    node.addEventListener("click",e => {if(performance.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
  });
  window.addEventListener("pointermove",pointerMove);
  window.addEventListener("pointerup",pointerEnd);
  window.addEventListener("pointercancel",pointerEnd);
  stage.addEventListener("pointermove",event => {
    if(event.pointerType === "touch") return;
    stage.classList.toggle("is-hovering",!event.target.closest("button,.progress"));
    cursor.style.transform = "translate("+(event.clientX-viewport.left-14)+"px,"+(event.clientY-viewport.top-14)+"px)";
  });
  stage.addEventListener("pointerleave",() => stage.classList.remove("is-hovering"));
  let lastWheel = -Infinity, lastWheelStep = -Infinity, wheelSum = 0;
  stage.addEventListener("wheel",e => {
    if(e.ctrlKey) return;
    e.preventDefault();
    const delta = Math.abs(e.deltaX)>Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const now = performance.now();
    if(now-lastWheel>170) wheelSum = 0;
    lastWheel = now;
    wheelSum += delta*(e.deltaMode===1 ? 16 : 1);
    if (Math.abs(wheelSum)>=22 && now-lastWheelStep>250) {
      move(Math.round(target)+Math.sign(wheelSum));wheelSum = 0;lastWheelStep=now;
    }
  },{passive:false});
  rail.addEventListener("wheel",e => {
    if(e.ctrlKey) return;
    e.preventDefault();
    const delta = Math.abs(e.deltaX)>Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    move(fromPiecePosition(piecePosition(target)+delta*(e.deltaMode===1 ? 16 : 1)/cardSize));
  },{passive:false});
  window.addEventListener("keydown",e => {
    if(document.querySelector("dialog[open]") || e.altKey || e.ctrlKey || e.metaKey || e.target.closest("input,textarea")) return;
    if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End"].includes(e.key)) {
      e.preventDefault();
      if(e.key==="Home") go(0);
      else if(e.key==="End") go(count-1);
      else move(Math.round(target)+(["ArrowRight","ArrowDown"].includes(e.key) ? 1 : -1));
    }
  });
  const menu = document.querySelector(".mobile-menu");
  const toggle = document.querySelector(".menu-toggle");
  function closeMenu(){menu.hidden = true;toggle.setAttribute("aria-expanded","false");}
  toggle.addEventListener("click",() => {menu.hidden = !menu.hidden;toggle.setAttribute("aria-expanded",!menu.hidden);});
  document.addEventListener("click",e => {
    if(!e.target.closest(".masthead")) closeMenu();
    const trigger = e.target.closest("[data-action]");
    if(trigger) {closeMenu();panels.open(trigger.dataset.action);}
  });
  document.addEventListener("keydown",e => {if(e.key==="Escape" && !menu.hidden){closeMenu();toggle.focus();}});
  function updateShopping() {
    document.querySelector(".bag-count").textContent = "("+panels.bagCount()+")";
    groups.forEach((group,index) => group.querySelectorAll(".favorite").forEach((favorite,i) => {
      favorite.setAttribute("aria-pressed",panels.isFavorite(looks[index].products[i]));
    }));
  }
  window.addEventListener("odaline:update",updateShopping);
  new ResizeObserver(measure).observe(document.querySelector(".lookbook"));
  measure();
  updateShopping();
})();
