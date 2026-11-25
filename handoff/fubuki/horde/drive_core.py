"""Deterministic world-map steering, brakes, and distance-based selection."""
from math import sin,cos,hypot

def toward(value,target,maxdelta):
    return min(value+maxdelta,target) if target>value else max(value-maxdelta,target)

def step_controls(speed,yaw,throttle,steer,brake,dt,top_speed):
    dt=max(0.,min(.075,dt)); rev=.58*top_speed
    tgt=0. if brake else throttle*(top_speed if throttle>=0 else rev)
    rate=top_speed*(5.8 if brake else 3.9 if abs(tgt)<abs(speed) else 2.4)
    speed=toward(speed,tgt,rate*dt)
    spin=(-1. if speed<-.035 else 1.)*(1.08+1.42*min(1.,abs(speed)/top_speed))
    yaw+=steer*spin*dt
    dx= -sin(yaw)*speed*dt
    dy=  cos(yaw)*speed*dt
    return speed,yaw,(dx,dy)

def update_selection(active,stages,x,y,enter_radius,exit_radius):
    """Keep the previous stage in the outer band unless a new one is distinctly closer."""
    assert enter_radius>0 and exit_radius>enter_radius
    if not stages:return None
    def dist(q):
        hx,hy=stages[q][:2];return hypot(x-hx,y-hy)
    near=min(stages,key=lambda k:(dist(k),str(k))); nd=dist(near)
    if active in stages:
        ad=dist(active)
        if ad<=exit_radius:
            if near!=active and nd<=enter_radius and nd+.18*enter_radius<ad:return near
            return active
    return near if nd<=enter_radius else None
