from django.shortcuts import get_object_or_404, render

from .models import Idea

def idea_list(request):
    ideas = Idea.objects.all()
    status = request.GET.get('status')
    if status:
        ideas = ideas.filter(status = status)
    return render(request, "ideas/index.html",{"ideas":ideas})


def idea_detail(request, pk):
    # idea = Idea.objects.get(pk=pk)
    idea = get_object_or_404(Idea, pk = pk)
    current = Idea.Status.values.index(idea.status)
    steps =[
        { "label":label, 'reached':index <=current, 'current': index == current }
        for index, label in enumerate(Idea.Status.labels)
    ]
    return render(request, 'ideas/detail.html',{'idea':idea,'steps':steps})