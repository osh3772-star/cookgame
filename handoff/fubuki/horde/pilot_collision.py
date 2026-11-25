"""Free-steer 1-1 ground adapter for the local Blender shot, not canonical game physics."""
from dataclasses import dataclass
from math import ceil, cos, hypot, isfinite, radians, sin
from mathutils import Vector
from mathutils.bvhtree import BVHTree

@dataclass(frozen=True)
class Ground:
    z: float
    kind: str      # road | grass
    surface: str

@dataclass(frozen=True)
class MoveResult:
    position: tuple[float, float, float]
    blocked: bool
    ground: Ground | None

# A symmetric angular cone around the requested heading. Slide speed is the
# projection of the input onto the candidate direction, never a free speed boost.
_SLIDE = tuple((cos(radians(a))**2, cos(radians(a))*sin(radians(a)))
               for a in (15,30,45,60,75))

class PilotCollision:
    """Build a static world BVH once. Inputs and outputs use Blender world coordinates.

    Vehicle center can travel on road or grass. Probe center plus four footprint
    samples, subdivide fast deltas and retain tangential progress when glancing. Explicit
    ponds and cliffs remain blocked. Decorative tree and prop collision is out of scope.
    """
    def __init__(self, scene, depsgraph=None, *, radius=.29, step_height=.16,
                 clearance=.008, max_substep=.065):
        if depsgraph is None:
            import bpy
            depsgraph=bpy.context.evaluated_depsgraph_get()
        self.radius=radius
        self.step_height=step_height
        self.clearance=clearance
        self.max_substep=max_substep
        vs,fs,tags=[],[],[]
        for group in ('MAP_Terrain','MAP_Roads'):
            coll=scene.collection.children.get(group)
            if coll is None:
                raise ValueError(f'Missing scene collection {group}')
            for o in coll.all_objects:
                if o.type!='MESH' or 'center dash' in o.name.lower(): continue
                kind=('water' if 'pond' in o.name.lower() else 'grass') if group=='MAP_Terrain' else 'road'
                ep=o.evaluated_get(depsgraph)
                me=ep.to_mesh()
                try:
                    off=len(vs); m=ep.matrix_world
                    vs.extend(m@v.co for v in me.vertices)
                    for p in me.polygons:
                        fs.append(tuple(off+i for i in p.vertices))
                        tags.append((kind,o.name))
                finally: ep.to_mesh_clear()
        if not fs: raise ValueError('No pilot ground geometry found')
        self._tree=BVHTree.FromPolygons(vs,fs)
        self._tags=tags
        self._from_z=max(v.z for v in vs)+2
        self._max_z_dist=self._from_z-min(v.z for v in vs)+2

    def ground(self,x,y):
        if not (isfinite(x) and isfinite(y)): return None
        at,n,i,_distance=self._tree.ray_cast(Vector((x,y,self._from_z)),Vector((0,0,-1)),self._max_z_dist)
        if at is None: return None
        kind,src=self._tags[i]
        if kind=='water' or abs(n.z)<.78: return None
        return Ground(float(at.z),kind,src)

    def _footprint(self,x,y,z):
        center=self.ground(x,y)
        if not center or abs(center.z-z)>self.step_height:return None
        r=self.radius
        for dx,dy in ((r,0),(-r,0),(0,r),(0,-r),(.707*r,.707*r),(.707*r,-.707*r),(-.707*r,.707*r),(-.707*r,-.707*r)):
            g=self.ground(x+dx,y+dy)
            if not g or abs(g.z-center.z)>self.step_height:return None
        return center

    def move(self,start_xyz,delta_xy):
        x,y,z=map(float,start_xyz); dx,dy=map(float,delta_xy)
        if not all(isfinite(n) for n in (x,y,z,dx,dy)):raise ValueError('Expected finite coordinates')
        surface=self.ground(x,y)
        if not surface:return MoveResult((x,y,z),True,None)
        if abs(surface.z-z)>self.step_height:
            return MoveResult((x,y,z),True,surface)
        n=max(1,min(256,ceil(hypot(dx,dy)/self.max_substep)))
        # Large externally supplied single jumps also respect the maximum substep.
        dx,dy=dx/n,dy/n
        step=hypot(dx,dy)
        if step>self.max_substep:dx,dy=dx*self.max_substep/step,dy*self.max_substep/step
        blocked=step>self.max_substep+1e-9
        for _ in range(n):
            g=self._footprint(x+dx,y+dy,surface.z)
            if g:
                x,y,surface=x+dx,y+dy,g
                continue
            blocked=True
            # Try smallest deflection first. Left/right candidates have identical
            # projected gain; favor the smoother height if both are valid.
            for u,v in _SLIDE:
                if hypot(dx,dy)*u < .00008:break
                candidates=[]
                for sign in (-1.,1.):
                    a=dx*u-sign*dy*v; b=dy*u+sign*dx*v
                    g=self._footprint(x+a,y+b,surface.z)
                    if g:
                        # Reject axis-flips that are essentially head-on creep.
                        # Every accepted candidate has positive forward projection.
                        candidates.append((abs(g.z-surface.z),a,b,g))
                if candidates:
                    _,a,b,g=min(candidates,key=lambda choice:choice[0])
                    x,y,surface=x+a,y+b,g
                    break
        return MoveResult((x,y,surface.z+self.clearance),blocked,surface)
