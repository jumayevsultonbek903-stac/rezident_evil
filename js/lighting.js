// 2D Raycasting Lighting and Shadow Engine for Bio-Escape

export class LightingEngine {
  constructor() {
    this.flashlightFlicker = 1.0;
    this.flickerTimer = 0;
    this.flashlightOn = true;
  }

  // Find intersection of a ray (start x,y in direction angle) with a line segment (x1, y1 to x2, y2)
  getIntersection(startX, startY, angle, wall) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);

    const x1 = wall.x1;
    const y1 = wall.y1;
    const x2 = wall.x2;
    const y2 = wall.y2;

    const denominator = dx * (y2 - y1) - dy * (x2 - x1);
    if (Math.abs(denominator) < 0.000001) {
      return null; // Parallel lines
    }

    const t = ((x1 - startX) * (y2 - y1) - (y1 - startY) * (x2 - x1)) / denominator;
    const u = ((x1 - startX) * dy - (y1 - startY) * dx) / denominator;

    // t is distance along ray, u is segment position (0 to 1)
    if (t >= 0 && u >= 0 && u <= 1) {
      return {
        x: startX + t * dx,
        y: startY + t * dy,
        param: t
      };
    }

    return null;
  }

  // Calculate the vertices of the flashlight light cone + ambient light polygon
  calculateLightPolygon(playerX, playerY, playerAngle, walls, maxRange = 320, fov = 0.85) {
    const points = [];
    const numRays = 70;

    // 1. Cast flashlight rays within the field of view (FOV)
    if (this.flashlightOn) {
      const halfFov = fov / 2;
      const startAngle = playerAngle - halfFov;
      const endAngle = playerAngle + halfFov;

      for (let i = 0; i <= numRays; i++) {
        const rayAngle = startAngle + (i / numRays) * (endAngle - startAngle);
        let closestIntersection = null;

        for (const wall of walls) {
          const intersect = this.getIntersection(playerX, playerY, rayAngle, wall);
          if (intersect) {
            if (!closestIntersection || intersect.param < closestIntersection.param) {
              closestIntersection = intersect;
            }
          }
        }

        if (closestIntersection && closestIntersection.param < maxRange) {
          points.push({
            x: closestIntersection.x,
            y: closestIntersection.y,
            dist: closestIntersection.param,
            angle: rayAngle,
            type: 'flashlight'
          });
        } else {
          // If no wall intersection, end ray at maximum range
          points.push({
            x: playerX + Math.cos(rayAngle) * maxRange,
            y: playerY + Math.sin(rayAngle) * maxRange,
            dist: maxRange,
            angle: rayAngle,
            type: 'flashlight'
          });
        }
      }
    }

    // 2. Cast full 360-degree ambient rays for close-quarters visibility (very short range, e.g., 55px)
    const ambientPoints = [];
    const numAmbientRays = 30;
    const ambientRange = 55;

    for (let i = 0; i < numAmbientRays; i++) {
      const rayAngle = (i / numAmbientRays) * Math.PI * 2;
      let closestIntersection = null;

      for (const wall of walls) {
        const intersect = this.getIntersection(playerX, playerY, rayAngle, wall);
        if (intersect) {
          if (!closestIntersection || intersect.param < closestIntersection.param) {
            closestIntersection = intersect;
          }
        }
      }

      if (closestIntersection && closestIntersection.param < ambientRange) {
        ambientPoints.push({
          x: closestIntersection.x,
          y: closestIntersection.y,
          dist: closestIntersection.param,
          angle: rayAngle,
          type: 'ambient'
        });
      } else {
        ambientPoints.push({
          x: playerX + Math.cos(rayAngle) * ambientRange,
          y: playerY + Math.sin(rayAngle) * ambientRange,
          dist: ambientRange,
          angle: rayAngle,
          type: 'ambient'
        });
      }
    }

    return { flashlight: points, ambient: ambientPoints };
  }

  // Update flashlight flicker for horror battery effect
  update(dt) {
    this.flickerTimer += dt;
    if (this.flickerTimer > 0.1) {
      this.flickerTimer = 0;
      
      // Random quick flicker dips, simulating faulty generator/flashlight
      const rng = Math.random();
      if (rng > 0.95) {
        this.flashlightFlicker = 0.3 + Math.random() * 0.4; // heavy dim
      } else if (rng > 0.9) {
        this.flashlightFlicker = 0.75 + Math.random() * 0.15; // light flicker
      } else {
        this.flashlightFlicker = 0.95 + Math.random() * 0.05; // stable full strength
      }
    }
  }

  // Draw shadows and lighting using 2D canvas composite operations
  drawDarkness(ctx, width, height, playerX, playerY, playerAngle, walls) {
    // 1. Update lighting state
    this.update(0.016); // approximately 60fps dt

    const maxRange = 330;
    const fov = 0.9; // ~52 degrees
    const polygons = this.calculateLightPolygon(playerX, playerY, playerAngle, walls, maxRange, fov);

    // Create an offscreen buffer to draw the shadows
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = width;
    shadowCanvas.height = height;
    const sCtx = shadowCanvas.getContext('2d');

    // Fill buffer canvas with solid near-black darkness
    sCtx.fillStyle = 'rgba(5, 2, 2, 0.98)';
    sCtx.fillRect(0, 0, width, height);

    // Mask operations: carve out holes in the darkness
    sCtx.globalCompositeOperation = 'destination-out';

    // A. Carve out Flashlight Cone
    if (this.flashlightOn && polygons.flashlight.length > 0) {
      sCtx.beginPath();
      sCtx.moveTo(playerX, playerY);
      for (const p of polygons.flashlight) {
        sCtx.lineTo(p.x, p.y);
      }
      sCtx.closePath();

      // Create a radial gradient for fading flashlight intensity
      const grad = sCtx.createRadialGradient(
        playerX, playerY, 15,
        playerX, playerY, maxRange
      );
      
      const flickerVal = this.flashlightFlicker;
      grad.addColorStop(0, `rgba(255, 255, 240, ${1.0 * flickerVal})`);
      grad.addColorStop(0.3, `rgba(255, 255, 230, ${0.85 * flickerVal})`);
      grad.addColorStop(0.7, `rgba(220, 220, 180, ${0.4 * flickerVal})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      sCtx.fillStyle = grad;
      sCtx.fill();
    }

    // B. Carve out Ambient Light around player
    if (polygons.ambient.length > 0) {
      sCtx.beginPath();
      sCtx.moveTo(playerX, playerY);
      for (const p of polygons.ambient) {
        sCtx.lineTo(p.x, p.y);
      }
      sCtx.closePath();

      const ambGrad = sCtx.createRadialGradient(
        playerX, playerY, 5,
        playerX, playerY, 55
      );
      ambGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      ambGrad.addColorStop(0.4, 'rgba(255, 255, 255, 0.5)');
      ambGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      sCtx.fillStyle = ambGrad;
      sCtx.fill();
    }

    // Draw the shadow canvas over the main screen
    ctx.drawImage(shadowCanvas, 0, 0);

    // 3. Draw flashlight beam outline/particles for premium atmospheric fog effect
    if (this.flashlightOn) {
      ctx.save();
      ctx.globalAlpha = 0.05 * this.flashlightFlicker;
      ctx.fillStyle = '#ffffe0';
      ctx.beginPath();
      ctx.moveTo(playerX, playerY);
      for (const p of polygons.flashlight) {
        ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Check if a point (e.g. zombie position) is inside the illuminated zones
  isLit(targetX, targetY, playerX, playerY, playerAngle, walls) {
    // A. Ambient light check (within 55px and not behind walls)
    const distSq = (targetX - playerX) ** 2 + (targetY - playerY) ** 2;
    if (distSq < 50 * 50) {
      // Fast check: is there a wall blocking ambient visibility?
      let blocked = false;
      const angle = Math.atan2(targetY - playerY, targetX - playerX);
      const dist = Math.sqrt(distSq);
      for (const wall of walls) {
        const intersect = this.getIntersection(playerX, playerY, angle, wall);
        if (intersect && intersect.param < dist) {
          blocked = true;
          break;
        }
      }
      if (!blocked) return true;
    }

    if (!this.flashlightOn) return false;

    // B. Flashlight cone check
    const angleToTarget = Math.atan2(targetY - playerY, targetX - playerX);
    
    // Normalize difference angle to (-PI, PI)
    let angleDiff = angleToTarget - playerAngle;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;

    const fov = 0.9;
    if (Math.abs(angleDiff) <= fov / 2) {
      const dist = Math.sqrt(distSq);
      if (dist < 330) {
        // Raycast towards target to check if walls block flashlight
        let closestDist = dist;
        for (const wall of walls) {
          const intersect = this.getIntersection(playerX, playerY, angleToTarget, wall);
          if (intersect && intersect.param < closestDist) {
            closestDist = intersect.param;
          }
        }
        // If closest intersection is at or near target, it is lit!
        if (closestDist >= dist - 15) {
          return true;
        }
      }
    }

    return false;
  }
}
