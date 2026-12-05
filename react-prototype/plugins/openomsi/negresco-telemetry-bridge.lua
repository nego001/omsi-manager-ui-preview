-- Negresco Telemetry Bridge v1. Install manually in the player's openOMSI plugins folder.
-- Read-only bus API; UDP loopback only. No controls, triggers, native access or file I/O.
-- Add up to 16 exact numeric script variable names here after reviewing the BUS/CFG map.
local custom_names = {}
local port, sequence = 47836, 0
local numeric = {speed=true,rpm=true,gear=true,throttle=true,brake=true,clutch=true}
local boolean = {engine=true,electrics=true,doors_open=true,handbrake=true,horn=true,stop_request=true}
local function finite(v)
 return type(v) == "number" and v == v and math.abs(v) <= 1000000000
end
local function valid_name(v)
 return type(v) == "string" and #v <= 128 and v:match("^[A-Za-z_][A-Za-z0-9_]*$") ~= nil
end
local function sample()
 sequence = sequence + 1
 local state = omsi.bus.state()
 local packet = {version=1,source="negresco-openomsi-bridge",sequence=sequence,active=type(state)=="table"}
 if packet.active then
  for k in pairs(numeric) do if finite(state[k]) then packet[k]=state[k] end end
  for k in pairs(boolean) do if type(state[k])=="boolean" then packet[k]=state[k] end end
  local file=omsi.bus.file()
  if type(file)=="string" and #file<=512 then packet.busFile=file end
  local names,seen={},{}
  for i=1,math.min(#custom_names,16) do
   local n=custom_names[i]
   if valid_name(n) and not seen[n] then seen[n]=true;names[#names+1]=n end
  end
  if #names>0 then
   local values=omsi.bus.get_vars(names)
   if type(values)=="table" then
    local selected={}
    for _,n in ipairs(names) do if finite(values[n]) then selected[n]=values[n] end end
    if next(selected) then packet.custom=selected end
   end
  end
 end
 local data=omsi.json.encode(packet)
 if type(data)=="string" and #data<=8192 then omsi.send(port,data) end
end
-- Game-time timer: silence during pause is not evidence of engine shutdown.
omsi.every(0.1,sample)
