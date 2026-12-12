from django.shortcuts import render

from .models import Idea

def idea_list(request):
    ideas = Idea.objects.all()
    return render(request, "ideas/index.html",{"ideas":ideas})