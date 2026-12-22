import asyncio,sys,base64,subprocess,os,time
from playwright.async_api import async_playwright
W,H,FPS,A,B,out=int(sys.argv[1]),int(sys.argv[2]),60,int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]
async def main():
    ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','image2pipe','-framerate',str(FPS),'-c:v','mjpeg','-i','-','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-crf','15','-preset','veryfast','-g','60','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','tmp_'+out],stdin=subprocess.PIPE)
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--allow-file-access-from-files']);g=await b.new_page(viewport={'width':W,'height':H})
        await g.goto(f'file:///home/claude/reel/reel.html?w={W}&h={H}');await g.evaluate('ready');t0=time.time()
        for i in range(A,B):
            d=await g.evaluate(f"(frame({i}/{FPS},11),document.getElementById('c').toDataURL('image/jpeg',.95))");ff.stdin.write(base64.b64decode(d.split(',')[1]))
            if i-A==30:print('s/frame',(time.time()-t0)/31,flush=True)
        await b.close()
    ff.stdin.close();assert ff.wait()==0;os.rename('tmp_'+out,out)
asyncio.run(main())
