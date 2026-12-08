import styles from './cursor.module.css'
import { isMobileTouchDevice } from './utils';
import jingleBell from '../../public/jingle-bell.svg'

if (!isMobileTouchDevice()) {
    const body = document.body;

    body.addEventListener("mousedown", ()=>{
        body.classList.add("cursor-down")
    })

    body.addEventListener("mouseup", ()=>{
        body.classList.remove("cursor-down")
    })


    const complementCursor = document.createElement("div");
    const jingleBellContainer = document.createElement("div");

    const aPoint = { x: 60, y: 110 };
    const bPoint = { x: 440, y: 110 };

    var curveOffsetY = 32;

    // (0 = center of A-B points)
    var curveOffsetX = 0;

    var ctrlX = 0;
    var ctrlY = 0;

    const baseColor = "#b74b5d";
    const midColor = "#890B21";
    const stroke = 10;

    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "100vw");
    svg.setAttribute("height", "100vh");
    svg.setAttribute("style", `
      position: fixed;
      left:0;
      top:0;
      z-index:1;
      pointer-events:none;
      user-select:none;
      will-change:transform;
    `);

    const defs = document.createElementNS(svgNS, "defs");
    const grad = document.createElementNS(svgNS, "linearGradient");
    grad.setAttribute("id", "gradRope");
    grad.setAttribute("gradientUnits", "userSpaceOnUse");

    function doStop(offset:string, color:string) {
      const stop = document.createElementNS(svgNS, "stop");
      stop.setAttribute("offset", offset);
      stop.setAttribute("stop-color", color);
      return stop;
    }

    grad.appendChild(doStop("0%", baseColor));
    grad.appendChild(doStop("50%", midColor));
    grad.appendChild(doStop("100%", baseColor));
    defs.appendChild(grad);
    svg.appendChild(defs);

    const path = document.createElementNS(svgNS, "path");

    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "url(#gradRope)");
    path.setAttribute("stroke-width", stroke.toString());
    path.setAttribute("stroke-linecap", "round");

    svg.appendChild(path);

    const mouse = {
        x: 0,
        y: 0,
        current: {
            x: 0,
            y: 0,
        },
        currentAngle: 0,
        targetAngle: 100,
        animate: function() {
            const xDistance = this.x - this.current.x;
            const yDistance = this.y - this.current.y;

            const speed = Math.hypot(xDistance, yDistance);

            if (speed > 2) {
                this.targetAngle = Math.atan2(yDistance, xDistance) * (180 / Math.PI) + 70;
            } else {
                this.targetAngle = 0;
            }

            let angleDiff = this.targetAngle - (this.currentAngle || 0);
            angleDiff = ((angleDiff + 180) % 360 + 360) % 360 - 180;

            const rotationFriction = speed > 2 ? 0.15 : 0.04;
            this.currentAngle = (this.currentAngle || 0) + ((angleDiff) * rotationFriction);

            this.current.x += xDistance * 0.08;
            this.current.y += yDistance * 0.1;
            aPoint.x = this.x + 20;
            aPoint.y = this.y + 20;

            bPoint.x = this.current.x + 38;
            bPoint.y = this.current.y + 40;

            curveOffsetX = (xDistance + yDistance) * 0.15 + 2.2;
            curveOffsetY = 65 / (1 + Math.abs(yDistance) + Math.abs(xDistance) * 0.08);

            ctrlX = (aPoint.x + bPoint.x) / 2 + curveOffsetX;
            ctrlY = (aPoint.y + bPoint.y) / 2 + curveOffsetY;
            grad.setAttribute("x1", aPoint.x.toString());
            grad.setAttribute("y1", aPoint.y.toString());
            grad.setAttribute("x2", bPoint.x.toString());
            grad.setAttribute("y2", bPoint.y.toString());
            const d = `M ${aPoint.x} ${aPoint.y} Q ${ctrlX} ${ctrlY} ${bPoint.x} ${bPoint.y}`;

            path.setAttribute("d", d);

            jingleBellContainer.style.transform =
              `
                rotate(${this.currentAngle}deg)
              `;
            complementCursor.style.transform =
              `
                translate3d(${this.current.x}px, ${this.current.y}px, 0)
              `;


            if (Math.abs(xDistance) < 0.05 && Math.abs(yDistance) < 0.05) {
                this.currentAngle = (this.currentAngle || 0) + ((angleDiff) * rotationFriction);
                this.animationActive = false;
                return;
            }

            requestAnimationFrame(this.animate.bind(this));
        },
        animationActive: false,
    }
    window.addEventListener('mousemove', (e) => {
        mouse.x = e.clientX;
        mouse.y = e.clientY;

        if (!mouse.animationActive) {
            mouse.animationActive = true;
            requestAnimationFrame(mouse.animate.bind(mouse));
        }
    })

  window.addEventListener('mouseover', (e) => {
    complementCursor.classList.add(styles.show);
  })

  complementCursor.classList.add(styles.complementCursor);

  fetch(jingleBell.src).then(async (response) => {
    return await response.text();
  }).then((response) => {
    jingleBellContainer.innerHTML = response;
  });

  complementCursor.appendChild(jingleBellContainer);


  document.body.appendChild(complementCursor);

  document.body.appendChild(svg);
}
